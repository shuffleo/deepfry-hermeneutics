// The loupe's lens pass (LP5, LP6, LP8): magnify-3d's glass over the stage, with a thin metal rim, a faint highlight
// and a soft drop shadow, so nothing in the DOM covers the image. The glass profile is MIT © 2019 Amit Diamant
// (https://github.com/amitdiamant/magnify-3d); src/model/lens.ts is its CPU twin.
import {
  Color,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NoColorSpace,
  PlaneGeometry,
  ShaderMaterial,
  Texture,
} from "three"
import { NO_CROP, frameToStage, type Point, type View2D } from "@/model/geometry"
import { BASE_COLOR, PLANE_VERTEX, type BasePass } from "./base"

// The stage as a unit square, for the lens's centre in the plane's own coordinates.
const UNIT = { x: 0, y: 0, w: 1, h: 1 }

// What the app asks the stage to draw: where the lens stands in frame units, how far its scale-in has run, and its
// look from the Loupe group.
export type LensView = {
  x: number
  y: number
  r: number
  zoom: number
  exp: number
  scale: number
  opacity: number
}

export type LensStyle = { rimPx: number; rimColor: string; shadow: number; highlight: number; crosshair: boolean }

export type LensPass = {
  // Draws the lens over the stage, sampling `zoom` inside it when given and the stage's own picture otherwise. The lens
  // stands on its frame point wherever the touch zoom `stage` has moved it, at its own size on the stage.
  update(
    view: LensView | null,
    style: LensStyle,
    zoom: ImageBitmap | null,
    backing: { width: number; height: number },
    cssWidth: number,
    stage: View2D,
  ): void
  dispose(): void
}

const fragmentShader = /* glsl */ `
${BASE_COLOR}
uniform sampler2D uZoom;
uniform float uZoomOn;
uniform vec2 uCenter;
uniform vec2 uRes;
uniform float uRadius;
uniform float uMag;
uniform float uExp;
uniform float uRim;
uniform vec3 uRimColor;
uniform float uShadow;
uniform float uHighlight;
uniform float uCross;
uniform float uPx;
uniform float uScale;
uniform float uOpacity;
varying vec2 vUv;

vec3 glass(vec2 uv) {
  if (uZoomOn < 0.5) return baseColor(uv).rgb;
  vec2 f = frameUv(uv);
  return inFrame(f) ? texture2D(uZoom, f).rgb : vec3(0.0);
}

void main() {
  vec2 o = (vUv - uCenter) * uRes;
  float d = length(o);
  float aa = uPx;
  float outer = uRadius + uRim;

  // The drop shadow: below the lens and soft, scaled with it.
  float blur = 12.0 * uPx * uScale + 1.0;
  float sd = length(o - vec2(0.0, 4.0 * uPx * uScale)) - outer;
  float shadowA = uShadow * (1.0 - smoothstep(-blur * 0.5, blur, sd));

  // The rim: brushed metal lit from above, darker towards its edges.
  float lit = 0.5 - 0.5 * o.y / max(d, 1e-3);
  float across = uRim > 0.0 ? clamp((d - uRadius) / uRim, 0.0, 1.0) : 0.0;
  vec3 col = uRimColor * mix(0.7, 1.12, lit) * (0.82 + 0.18 * sin(3.14159 * across));

  if (d < uRadius) {
    // magnify-3d: the full zoom across most of the glass, falling to 1 at the rim as t^exp rises.
    float t = d / uRadius;
    float m = 1.0 + (uMag - 1.0) * (1.0 - pow(t, uExp));
    vec3 seen = glass(uCenter + (vUv - uCenter) / m);
    // A faint highlight along the upper left of the glass, and a little shade where it meets the rim.
    float h = uHighlight * smoothstep(0.6, 0.98, t) * clamp(dot(o / max(d, 1e-3), vec2(-0.6, -0.8)), 0.0, 1.0);
    seen = mix(seen, vec3(1.0), h) * (1.0 - 0.18 * smoothstep(0.9, 1.0, t));
    if (uCross > 0.5 && d < 0.2 * uRadius && min(abs(o.x), abs(o.y)) < 0.5 * uPx) seen = mix(seen, vec3(1.0) - seen, 0.75);
    col = mix(seen, col, smoothstep(uRadius - aa, uRadius, d));
  }

  float lensA = 1.0 - smoothstep(outer - aa, outer, d);
  float a = lensA + shadowA * (1.0 - lensA);
  if (a * uOpacity < 0.002) discard;
  gl_FragColor = vec4(col * lensA / max(a, 1e-4), a * uOpacity);
}`

export function createLensPass(base: BasePass, canvas: HTMLCanvasElement, cover: Point = NO_CROP): LensPass {
  const geometry = new PlaneGeometry(2, 2)
  const u = {
    uZoom: { value: null as Texture | null },
    uZoomOn: { value: 0 },
    uCenter: { value: [0.5, 0.5] },
    uRes: { value: [1, 1] },
    uRadius: { value: 0 },
    uMag: { value: 1 },
    uExp: { value: 35 },
    uRim: { value: 0 },
    uRimColor: { value: new Color() },
    uShadow: { value: 0 },
    uHighlight: { value: 0 },
    uCross: { value: 0 },
    uPx: { value: 1 },
    uScale: { value: 0 },
    uOpacity: { value: 1 },
  }
  const material = new ShaderMaterial({
    vertexShader: PLANE_VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    uniforms: { ...base.uniforms, ...u },
  })
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = 2
  mesh.visible = false
  const remove = base.overlay(mesh)
  let zoomTexture: { texture: Texture; source: ImageBitmap } | null = null

  const textureOf = (bitmap: ImageBitmap) => {
    if (zoomTexture?.source === bitmap) return zoomTexture.texture
    zoomTexture?.texture.dispose()
    const texture = new Texture(bitmap)
    texture.flipY = false
    texture.colorSpace = NoColorSpace
    texture.magFilter = LinearFilter
    texture.minFilter = LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.needsUpdate = true
    zoomTexture = { texture, source: bitmap }
    return texture
  }
  const forget = () => {
    zoomTexture?.texture.dispose()
    zoomTexture = null
  }
  canvas.addEventListener("webglcontextlost", forget)

  return {
    update(view, style, zoom, backing, cssWidth, stage) {
      mesh.visible = !!view && view.scale > 0 && view.opacity > 0
      if (!view || !mesh.visible) return
      const px = backing.width / Math.max(1, cssWidth)
      const centre = frameToStage(view, UNIT, stage, cover)
      u.uZoom.value = zoom ? textureOf(zoom) : null
      u.uZoomOn.value = zoom ? 1 : 0
      u.uCenter.value = [centre.x, centre.y]
      u.uRes.value = [backing.width, backing.height]
      u.uRadius.value = view.r * backing.width * view.scale
      u.uMag.value = view.zoom
      u.uExp.value = view.exp
      u.uRim.value = style.rimPx * px * view.scale
      // The stage writes bytes as they are (LinearSRGB out), so the rim's hex goes in untouched too.
      u.uRimColor.value.setStyle(style.rimColor, LinearSRGBColorSpace)
      u.uShadow.value = style.shadow
      u.uHighlight.value = style.highlight
      u.uCross.value = style.crosshair ? 1 : 0
      u.uPx.value = px
      u.uScale.value = view.scale
      u.uOpacity.value = view.opacity
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", forget)
      remove()
      forget()
      geometry.dispose()
      material.dispose()
    },
  }
}

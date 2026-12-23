import {
  type IUniform,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NoColorSpace,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Texture,
  Vector4,
  WebGLRenderer,
  Vector3,
  Vector2,
  WebGLRenderTarget,
} from "three"
import { NO_CROP, type Point, type View2D } from "@/model/geometry"
import type { Capture } from "../probe"

// A picture for one of the textures.
export type Layer = { source: ImageBitmap; width: number; height: number }

// What the base pass draws: up to MAX_LAYERS pictures mixed by their weights, which add up to 1 (MD1).
export type Pass = { layers: readonly { layer: Layer; weight: number }[] }

export type BasePass = {
  setSize(width: number, height: number): void
  // The touch zoom the plane and every overlay draw through.
  setView(view: View2D): void
  draw(pass: Pass): void
  // The covered base pass alone, at the visible size of its heaviest picture: overlays stay out of it.
  capture(pass: Pass, rows?: number): Capture
  // The base pass's uniforms, for an overlay that draws the same picture through `baseColor`.
  uniforms: Record<string, IUniform>
  // Adds a mesh drawn over the base pass in the same render, until the returned function removes it.
  overlay(mesh: Mesh): () => void
  dispose(): void
}

const TEXTURES = ["uT0", "uT1", "uT2", "uT3"] as const

// The heaviest picture in a pass, which sizes the capture and stands for the frame on screen.
export function mainLayer(pass: Pass): Layer {
  return pass.layers.reduce((a, b) => (b.weight > a.weight ? b : a)).layer
}

// Textures arrive top row first (flipY off, which ImageBitmap needs), so the plane flips v.
export const PLANE_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = vec2(uv.x, 1.0 - uv.y);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

// MD1: the stills on screen, mixed by weight. A settled frame weighs 1 on its own texture. Overlays sample the same
// picture anywhere on the stage through baseColor.
// ZM1: uView is the touch zoom (scale, x, y), so frameUv is src/model/geometry.ts's stageToFrame. At fit it passes the
// stage point through untouched for a matching source ratio; otherwise uCover maps centered proportional crop. Past the frame's edges, where the rubber
// band takes the picture, the screen's black shows.
export const BASE_COLOR = /* glsl */ `
uniform sampler2D uT0;
uniform sampler2D uT1;
uniform sampler2D uT2;
uniform sampler2D uT3;
uniform vec4 uW;
uniform vec3 uView;
uniform vec2 uCover;
vec2 frameUv(vec2 uv) {
  if (uView == vec3(1.0, 0.0, 0.0) && uCover == vec2(1.0)) return uv;
  return 0.5 + (uView.yz + (uv - 0.5) / uView.x) / uCover;
}
bool inFrame(vec2 f) {
  return f.x >= 0.0 && f.x <= 1.0 && f.y >= 0.0 && f.y <= 1.0;
}
vec4 baseColor(vec2 uv) {
  vec2 f = frameUv(uv);
  if (!inFrame(f)) return vec4(0.0, 0.0, 0.0, 1.0);
  vec4 c = texture2D(uT0, f) * uW.x;
  if (uW.y > 0.0) c += texture2D(uT1, f) * uW.y;
  if (uW.z > 0.0) c += texture2D(uT2, f) * uW.z;
  if (uW.w > 0.0) c += texture2D(uT3, f) * uW.w;
  return c;
}`

const fragmentShader = /* glsl */ `
${BASE_COLOR}
varying vec2 vUv;
void main() {
  gl_FragColor = baseColor(vUv);
}`

// The stage's base pass: one plane, four textures and their weights. Colors pass through untouched, so a settled frame
// shows the still's own bytes.
export function createBasePass(canvas: HTMLCanvasElement, cover: Point = NO_CROP): BasePass {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" })
  renderer.setPixelRatio(1)
  renderer.outputColorSpace = LinearSRGBColorSpace
  const material = new ShaderMaterial({
    vertexShader: PLANE_VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uT0: { value: null },
      uT1: { value: null },
      uT2: { value: null },
      uT3: { value: null },
      uW: { value: new Vector4(1, 0, 0, 0) },
      uView: { value: new Vector3(1, 0, 0) },
      uCover: { value: new Vector2(cover.x, cover.y) },
    },
  })
  const geometry = new PlaneGeometry(2, 2)
  const scene = new Scene().add(new Mesh(geometry, material))
  const camera = new OrthographicCamera()
  const overlays = new Set<Mesh>()
  const textures = new Map<Layer["source"], { texture: Texture; width: number; height: number }>()

  const textureOf = (layer: Layer) => {
    let entry = textures.get(layer.source)
    if (entry && (entry.width !== layer.width || entry.height !== layer.height)) {
      entry.texture.dispose()
      entry = undefined
    }
    if (!entry) {
      const texture = new Texture(layer.source)
      texture.flipY = false
      texture.colorSpace = NoColorSpace
      texture.magFilter = LinearFilter
      texture.generateMipmaps = true
      texture.minFilter = LinearMipmapLinearFilter
      texture.needsUpdate = true
      entry = { texture, width: layer.width, height: layer.height }
      textures.set(layer.source, entry)
    }
    return entry.texture
  }

  const bind = (pass: Pass) => {
    const layers = pass.layers.slice(0, TEXTURES.length)
    const bound = layers.map((l) => textureOf(l.layer))
    const kept = new Set(layers.map((l) => l.layer.source))
    for (const [source, entry] of textures) {
      if (kept.has(source)) continue
      entry.texture.dispose()
      textures.delete(source)
    }
    const u = material.uniforms
    // Unused slots hold the first picture at weight 0, so no sampler is left without a texture.
    TEXTURES.forEach((name, i) => (u[name]!.value = bound[i] ?? bound[0]))
    const w = layers.map((l) => l.weight)
    ;(u.uW!.value as Vector4).set(w[0] ?? 1, w[1] ?? 0, w[2] ?? 0, w[3] ?? 0)
  }

  // A lost context takes every texture with it; the next draw uploads the pictures again from the store.
  const forget = () => {
    for (const entry of textures.values()) entry.texture.dispose()
    textures.clear()
  }
  canvas.addEventListener("webglcontextlost", forget)

  return {
    setSize(width, height) {
      renderer.setSize(width, height, false)
    },
    setView(view) {
      ;(material.uniforms.uView!.value as Vector3).set(view.scale, view.x, view.y)
    },
    draw(pass) {
      bind(pass)
      renderer.render(scene, camera)
    },
    capture(pass, rows) {
      const { width: sourceWidth, height: sourceHeight } = mainLayer(pass)
      const width = Math.max(1, Math.round(sourceWidth / cover.x))
      const height = Math.max(1, Math.round(sourceHeight / cover.y))
      const take = Math.min(rows ?? height, height)
      const target = new WebGLRenderTarget(width, height, { depthBuffer: false, generateMipmaps: false })
      bind(pass)
      const shown = [...overlays].filter((m) => m.visible)
      for (const m of shown) m.visible = false
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      for (const m of shown) m.visible = true
      const pixels = new Uint8Array(width * take * 4)
      renderer.readRenderTargetPixels(target, 0, 0, width, take, pixels)
      renderer.setRenderTarget(null)
      target.dispose()
      // GL reads from the bottom row up.
      const data: number[] = []
      for (let y = take - 1; y >= 0; y--) data.push(...pixels.subarray(y * width * 4, (y + 1) * width * 4))
      return { width, height: take, data }
    },
    uniforms: material.uniforms,
    overlay(mesh) {
      overlays.add(mesh)
      scene.add(mesh)
      return () => {
        overlays.delete(mesh)
        scene.remove(mesh)
      }
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", forget)
      forget()
      geometry.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}

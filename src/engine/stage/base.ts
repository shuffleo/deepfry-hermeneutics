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
  VideoTexture,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three"
import { unreachable } from "@/model/unreachable"
import type { Settings } from "@/settings/registry"
import type { Capture } from "../probe"

export type Style = Settings["image.style"]

// A picture for one of the two textures. A video layer names the frame it holds, and a new frame uploads again.
export type Layer = { source: ImageBitmap; width: number; height: number } | { source: HTMLVideoElement; width: number; height: number; frame: number }

// What the base pass draws: `a`, or `a` mixed into `b` by `mix` in the MD2 style.
export type Pass = { a: Layer; b: Layer | null; mix: number; style: Style; push: number; displace: number }

export type BasePass = {
  setSize(width: number, height: number): void
  draw(pass: Pass): void
  // The base pass alone, at the source's size: overlays stay out of it.
  capture(pass: Pass, rows?: number): Capture
  // The base pass's uniforms, for an overlay that draws the same picture through `baseColor`.
  uniforms: Record<string, IUniform>
  // Adds a mesh drawn over the base pass in the same render, until the returned function removes it.
  overlay(mesh: Mesh): () => void
  dispose(): void
}

const styleIndex = (style: Style) => {
  switch (style) {
    case "crossfade":
      return 0
    case "push":
      return 1
    case "displace":
      return 2
    default:
      return unreachable(style)
  }
}

// Textures arrive top row first (flipY off, which ImageBitmap needs), so the plane flips v.
export const PLANE_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = vec2(uv.x, 1.0 - uv.y);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

// MD2. push: a crossfade where the outgoing still grows by uPush and the incoming one settles from that size to its
// own. displace: each still's sampling is pushed by the other's luminance, fading out as it arrives. Overlays sample
// the same picture anywhere through baseColor.
export const BASE_COLOR = /* glsl */ `
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uMix;
uniform int uStyle;
uniform float uPush;
uniform float uDisplace;
vec2 scaled(vec2 uv, float s) { return (uv - 0.5) / s + 0.5; }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec4 baseColor(vec2 uv) {
  vec2 ua = uv;
  vec2 ub = uv;
  if (uStyle == 1) {
    ua = scaled(uv, 1.0 + uPush * uMix);
    ub = scaled(uv, 1.0 + uPush * (1.0 - uMix));
  } else if (uStyle == 2) {
    float la = luma(texture2D(uA, uv).rgb);
    float lb = luma(texture2D(uB, uv).rgb);
    ua = uv + (lb - 0.5) * uDisplace * uMix;
    ub = uv - (la - 0.5) * uDisplace * (1.0 - uMix);
  }
  return mix(texture2D(uA, ua), texture2D(uB, ub), uMix);
}`

const fragmentShader = /* glsl */ `
${BASE_COLOR}
varying vec2 vUv;
void main() {
  gl_FragColor = baseColor(vUv);
}`

// The stage's base pass: one plane, two textures and a mix uniform. Colors pass through untouched, so a settled frame
// shows the still's own bytes.
export function createBasePass(canvas: HTMLCanvasElement): BasePass {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" })
  renderer.setPixelRatio(1)
  renderer.outputColorSpace = LinearSRGBColorSpace
  const material = new ShaderMaterial({
    vertexShader: PLANE_VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: { uA: { value: null }, uB: { value: null }, uMix: { value: 0 }, uStyle: { value: 0 }, uPush: { value: 0 }, uDisplace: { value: 0 } },
  })
  const geometry = new PlaneGeometry(2, 2)
  const scene = new Scene().add(new Mesh(geometry, material))
  const camera = new OrthographicCamera()
  const overlays = new Set<Mesh>()
  const textures = new Map<Layer["source"], { texture: Texture; width: number; height: number; frame: number | null }>()

  const textureOf = (layer: Layer) => {
    let entry = textures.get(layer.source)
    if (entry && (entry.width !== layer.width || entry.height !== layer.height)) {
      entry.texture.dispose()
      entry = undefined
    }
    const frame = "frame" in layer ? layer.frame : null
    if (!entry) {
      // VideoTexture uploads each new frame the element presents and sizes itself from the video, not the element.
      const texture = layer.source instanceof HTMLVideoElement ? new VideoTexture(layer.source) : new Texture(layer.source)
      texture.flipY = false
      texture.colorSpace = NoColorSpace
      texture.magFilter = LinearFilter
      texture.generateMipmaps = frame === null
      texture.minFilter = frame === null ? LinearMipmapLinearFilter : LinearFilter
      texture.needsUpdate = true
      entry = { texture, width: layer.width, height: layer.height, frame }
      textures.set(layer.source, entry)
    } else if (frame !== entry.frame) {
      entry.texture.needsUpdate = true
      entry.frame = frame
    }
    return entry.texture
  }

  const bind = (pass: Pass) => {
    const a = textureOf(pass.a)
    const b = pass.b ? textureOf(pass.b) : a
    for (const [source, entry] of textures) {
      if (source === pass.a.source || source === pass.b?.source) continue
      entry.texture.dispose()
      textures.delete(source)
    }
    const u = material.uniforms
    u.uA!.value = a
    u.uB!.value = b
    u.uMix!.value = pass.b ? pass.mix : 0
    u.uStyle!.value = styleIndex(pass.style)
    u.uPush!.value = pass.push
    u.uDisplace!.value = pass.displace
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
    draw(pass) {
      bind(pass)
      renderer.render(scene, camera)
    },
    capture(pass, rows) {
      const { width, height } = pass.a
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

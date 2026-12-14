import {
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  WebGLRenderer,
} from "three"
import type { Moment, Plane } from "./variants"

export type OutroProbe = {
  planes: number
  landed: (number | "stage")[]
  moment: Moment | null
  disposed: boolean
  // What the renderer still held after disposal: nothing, once the layer is gone.
  memory: { geometries: number; textures: number } | null
}

declare global {
  interface Window {
    __hkOutro?: OutroProbe
  }
}

// The planes away from the stage never draw wider than a cluster image, so their bitmaps stop at this width; the
// ones that show large (frame 01 on the stage, and the last frame, over its reply when the outro starts) keep theirs.
const SMALL_WIDTH = 384
// A projection whose z = 0 plane maps one unit to one CSS px, so later variants can move planes in depth.
const FOV = 30
const MAX_DPR = 2
const MAX_MIP_BIAS = 6

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

// Covers the plane with the image as object-fit: cover does, rounds its corners, and blurs by sampling a coarser mip.
// The bitmaps are not flipped on upload, so v runs down.
const FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform vec2 size;
uniform float aspect;
uniform float radius;
uniform float opacity;
uniform float blur;
varying vec2 vUv;
void main() {
  float plane = size.x / size.y;
  vec2 scale = plane > aspect ? vec2(1.0, aspect / plane) : vec2(plane / aspect, 1.0);
  vec2 uv = 0.5 + (vec2(vUv.x, 1.0 - vUv.y) - 0.5) * scale;
  vec4 color = texture2D(map, uv, blur * ${MAX_MIP_BIAS.toFixed(1)});
  vec2 q = abs((vUv - 0.5) * size) - size * 0.5 + radius;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  float a = clamp(0.5 - d, 0.0, 1.0) * opacity;
  gl_FragColor = vec4(color.rgb * a, a);
}`

const bitmaps = new Map<string, Promise<ImageBitmap>>()

async function bitmapOf(url: string, width: number | null): Promise<ImageBitmap> {
  const blob = await (await fetch(url)).blob()
  const bitmap = await createImageBitmap(blob, width ? { resizeWidth: width, resizeQuality: "medium" } : {})
  if (!width || bitmap.width <= width * 1.5) return bitmap
  // An engine that ignores the resize options decodes at full size; shrink it before it reaches the GPU.
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = Math.round((bitmap.height * width) / bitmap.width)
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return createImageBitmap(canvas)
}

// Decodes and resizes each frame's mid tier off the main thread, from the HTTP cache the chat filled. Safe to call
// again: each URL decodes once.
export function prepare(urls: readonly string[]): Promise<ImageBitmap[]> {
  return Promise.all(
    urls.map((url, i) => {
      const large = i === 0 || i === urls.length - 1
      const key = `${url}#${large ? "full" : SMALL_WIDTH}`
      let b = bitmaps.get(key)
      if (!b) bitmaps.set(key, (b = bitmapOf(url, large ? null : SMALL_WIDTH)))
      return b
    }),
  )
}

export type Layer = {
  canvas: HTMLCanvasElement
  planes: Plane[]
  group: { x: number; y: number; scale: number }
  // How far the layout the planes were placed in sits from the root's top left now that the root has resized; the
  // planes keep their places around its centre.
  offset: { x: number; y: number }
  probe: OutroProbe
  // Uploads the textures a few per frame, so the first frame of the outro does not upload all of them.
  warm(): Promise<void>
  render(): void
  resize(view: { width: number; height: number }): void
  dispose(): void
}

// The outro's one canvas over the whole viewport, inside `host`. Plane i shows `sources[frameOf(i)]`.
export function createLayer(o: {
  host: HTMLElement
  sources: readonly ImageBitmap[]
  frameOf: (plane: number) => number
  planes: Plane[]
  view: { width: number; height: number }
}): Layer {
  const { width, height } = o.view
  const canvas = document.createElement("canvas")
  canvas.dataset.part = "outro-canvas"
  canvas.setAttribute("aria-hidden", "true")
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "1" })
  const renderer = new WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" })
  renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_DPR))
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = LinearSRGBColorSpace
  const camera = new PerspectiveCamera(FOV, width / height, 1, 100_000)
  const frame = (w: number, h: number) => {
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.set(w / 2, -h / 2, h / 2 / Math.tan((FOV / 2) * (Math.PI / 180)))
    camera.updateProjectionMatrix()
  }
  frame(width, height)
  const scene = new Scene()
  const geometry = new PlaneGeometry(1, 1)
  const textures = o.sources.map((source) => {
    const t = new Texture(source)
    t.flipY = false
    t.colorSpace = NoColorSpace
    t.minFilter = LinearMipmapLinearFilter
    t.magFilter = LinearFilter
    t.generateMipmaps = true
    t.needsUpdate = true
    return t
  })
  const meshes = o.planes.map((_, i) => {
    const source = o.sources[o.frameOf(i)]!
    const material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        map: { value: textures[o.frameOf(i)] },
        size: { value: new Vector2(1, 1) },
        aspect: { value: source.width / source.height },
        radius: { value: 0 },
        opacity: { value: 1 },
        blur: { value: 0 },
      },
    })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  })
  o.host.append(canvas)
  const probe: OutroProbe = { planes: o.planes.length, landed: [], moment: null, disposed: false, memory: null }
  window.__hkOutro = probe
  const group = { x: width / 2, y: height / 2, scale: 1 }
  const offset = { x: 0, y: 0 }

  const render = () => {
    if (probe.disposed) return
    const s = group.scale
    o.planes.forEach((p, i) => {
      const mesh = meshes[i]!
      const u = mesh.material.uniforms
      const w = p.w * s
      const h = p.h * s
      mesh.position.set(offset.x + group.x + (p.x - group.x) * s, -(offset.y + group.y + (p.y - group.y) * s), 0)
      mesh.scale.set(w, h, 1)
      mesh.rotation.z = (-p.rot * Math.PI) / 180
      mesh.renderOrder = p.z
      mesh.visible = p.opacity > 0
      u.size!.value.set(w, h)
      u.radius!.value = Math.min(p.radius * s, w / 2, h / 2)
      u.opacity!.value = p.opacity
      u.blur!.value = p.blur
    })
    renderer.render(scene, camera)
  }

  return {
    canvas,
    planes: o.planes,
    group,
    offset,
    probe,
    async warm() {
      for (let i = 0; i < textures.length; i += 6) {
        for (const t of textures.slice(i, i + 6)) renderer.initTexture(t)
        await new Promise(requestAnimationFrame)
        if (probe.disposed) return
      }
    },
    render,
    resize(view) {
      if (probe.disposed) return
      frame(view.width, view.height)
      offset.x = (view.width - width) / 2
      offset.y = (view.height - height) / 2
      render()
    },
    dispose() {
      if (probe.disposed) return
      for (const mesh of meshes) mesh.material.dispose()
      geometry.dispose()
      for (const t of textures) t.dispose()
      // A replay decodes them again from the HTTP cache rather than keeping 50 bitmaps alive in the editor.
      for (const b of o.sources) b.close()
      bitmaps.clear()
      probe.memory = { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }
      probe.disposed = true
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}

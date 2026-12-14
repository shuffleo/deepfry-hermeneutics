// The hover cue (HV1): the picture breaks into blocks under the pointer that drift with its motion and settle back,
// with a slight RGB split. After atelier-ui's Pixel Media and Codrops' grid distortion: a grid of offsets the pointer
// pushes and a trail factor relaxes, sampled as a nearest-filtered texture so whole blocks move together.
import { DataTexture, FloatType, Mesh, NearestFilter, PlaneGeometry, RGFormat, ShaderMaterial } from "three"
import type { Point } from "@/model/geometry"
import { BASE_COLOR, PLANE_VERTEX, type BasePass } from "./base"

export type HoverConfig = { grid: number; radius: number; strength: number; trail: number }

export type HoverField = {
  // Blocks per axis, and each block's offset as x, y pairs in frame units, row by row from the top.
  readonly grid: number
  readonly cells: Float32Array
  // The pointer at a frame point; the move from the last point pushes the blocks near it.
  move(p: Point, cfg: HoverConfig): void
  leave(): void
  // Relaxes every offset by the trail factor per 60 Hz frame, and snaps the field to zero once nothing shows.
  step(dtMs: number, cfg: HoverConfig): void
  energy(): number
  clear(): void
}

const FRAME_MS = 1000 / 60
// Below a ten-thousandth of the frame, an offset moves nothing on any stage.
const REST = 1e-4
// Codrops' push: the pointer's motion scaled by the strength and by how close each block is, capped at 10x.
const GAIN = 2
const MAX_POWER = 10

export function createHoverField(): HoverField {
  let grid = 0
  let cells = new Float32Array(0)
  let last: Point | null = null
  let energy = 0

  const fit = (n: number) => {
    if (n === grid) return
    grid = n
    cells = new Float32Array(2 * n * n)
    energy = 0
  }

  return {
    get grid() {
      return grid
    },
    get cells() {
      return cells
    },
    move(p, cfg) {
      fit(Math.round(cfg.grid))
      const from = last
      last = p
      if (!from || cfg.strength <= 0) return
      const vx = p.x - from.x
      const vy = p.y - from.y
      if (vx === 0 && vy === 0) return
      const reach = cfg.radius / grid
      const gx = p.x * grid
      const gy = p.y * grid
      const lo = (v: number) => Math.max(0, Math.floor(v - cfg.radius))
      const hi = (v: number) => Math.min(grid - 1, Math.ceil(v + cfg.radius))
      for (let j = lo(gy); j <= hi(gy); j++) {
        for (let i = lo(gx); i <= hi(gx); i++) {
          const d = Math.hypot(i + 0.5 - gx, j + 0.5 - gy)
          if (d >= cfg.radius) continue
          const power = Math.min(MAX_POWER, cfg.radius / Math.max(d, 1e-6))
          const k = 2 * (j * grid + i)
          cells[k] = clamp(cells[k]! + GAIN * cfg.strength * vx * power, reach)
          cells[k + 1] = clamp(cells[k + 1]! + GAIN * cfg.strength * vy * power, reach)
          energy = Math.max(energy, Math.abs(cells[k]!), Math.abs(cells[k + 1]!))
        }
      }
    },
    leave() {
      last = null
    },
    step(dtMs, cfg) {
      if (energy === 0) return
      const f = Math.pow(cfg.trail, dtMs / FRAME_MS)
      let max = 0
      for (let k = 0; k < cells.length; k++) {
        const v = cells[k]! * f
        cells[k] = v
        max = Math.max(max, Math.abs(v))
      }
      energy = max < REST ? 0 : max
      if (energy === 0) cells.fill(0)
    },
    energy: () => energy,
    clear() {
      cells.fill(0)
      energy = 0
    },
  }
}

const clamp = (v: number, reach: number) => Math.min(reach, Math.max(-reach, v))

const fragmentShader = /* glsl */ `
${BASE_COLOR}
uniform sampler2D uField;
uniform float uAberration;
varying vec2 vUv;
void main() {
  vec2 off = texture2D(uField, vUv).rg;
  if (abs(off.x) + abs(off.y) < ${REST.toFixed(6)}) discard;
  float r = baseColor(vUv - off * (1.0 + uAberration)).r;
  float g = baseColor(vUv - off).g;
  float b = baseColor(vUv - off * (1.0 - uAberration)).b;
  gl_FragColor = vec4(r, g, b, 1.0);
}`

export type HoverPass = {
  // Draws the field over the base pass, or nothing when it is null or at rest.
  update(field: HoverField | null, aberration: number): void
  dispose(): void
}

export function createHoverPass(base: BasePass): HoverPass {
  const geometry = new PlaneGeometry(2, 2)
  const material = new ShaderMaterial({
    vertexShader: PLANE_VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    uniforms: { ...base.uniforms, uField: { value: null }, uAberration: { value: 0 } },
  })
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = 1
  mesh.visible = false
  const remove = base.overlay(mesh)
  let texture: DataTexture | null = null

  return {
    update(field, aberration) {
      mesh.visible = !!field && field.energy() > 0
      if (!field || !mesh.visible) return
      if (!texture || texture.image.width !== field.grid) {
        texture?.dispose()
        texture = new DataTexture(field.cells, field.grid, field.grid, RGFormat, FloatType)
        texture.magFilter = NearestFilter
        texture.minFilter = NearestFilter
        texture.flipY = false
      }
      texture.image.data = field.cells
      texture.needsUpdate = true
      material.uniforms.uField!.value = texture
      material.uniforms.uAberration!.value = aberration
    },
    dispose() {
      remove()
      texture?.dispose()
      geometry.dispose()
      material.dispose()
    },
  }
}

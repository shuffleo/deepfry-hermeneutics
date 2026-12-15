import { gsap } from "gsap"
import { seeded } from "@/motion/typing"
import type { Settings } from "@/settings/registry"
import type { Box, Group, Plane, Rect } from "./layer"

export type View = { width: number; height: number }
export type Size = { w: number; h: number }
export type Moment = "gather" | "grid" | "rest" | "pan" | "landed"
export type GridParams = { columns: number; scatter: number; rotation: number; seed: number }
export type GridBox = Box & { cell: { x: number; y: number; w: number; h: number } }

export type Gather = {
  gsap: typeof gsap
  settings: Settings
  view: View
  // The thread's box in the planes' layout, between Gemini's header and composer, where the grid lays out.
  area: Rect
  // The images' width over height.
  aspect: number
  // Plane i shows frame i + 1 and starts over its image in the chat, or just above the viewport when the chat has
  // scrolled it away.
  planes: Plane[]
  group: Group
  // The prompts and replies, which fade as the images leave them. The Gemini header, composer and surface stay for the
  // pan.
  chrome: Element[]
  moment(m: Moment): void
}

// The stack's tilt either way, in degrees, so it reads as a pile of prints. Frame 01 lies straight on top.
const TILT = 3.5
// How far down each of the top images sits from the one above, so the pile shows its edge.
const STACK_STEP = 1.5
const STACK_EDGE = 12
// How long the stack holds before it spreads into the grid, in seconds.
const HOLD = 0.2
// Room left under the grid, inside the thread's box, for the "Start Analysis" label.
export const GRID_LABEL = 48
export const BREATH_SCALE = 1.04

// The cards that show at the top of the stack, and how many frames apart any two of them are.
export const TOP_CARDS = 6
export const TOP_GAP = 6

// OT1: the frame at each depth of the stack, top first. Frame 01 is always on top, and the other frames lie under it
// in a seeded shuffle. Neighbouring frames look alike, so the cards just under frame 01 come from far apart in the run.
export function stackOrder(n: number, seed: number): number[] {
  if (n <= 0) return []
  const rest = Array.from({ length: n - 1 }, (_, i) => i + 1)
  const random = seeded(seed)
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[rest[i], rest[j]] = [rest[j]!, rest[i]!]
  }
  const top = [0]
  for (const f of rest) {
    if (top.length >= TOP_CARDS) break
    if (top.every((t) => Math.abs(t - f) >= TOP_GAP)) top.push(f)
  }
  return [...top, ...rest.filter((f) => !top.includes(f))]
}

// OT7: each image's delay in ms, the first at 0 and the last at `spread`. The ease spaces the gaps, so no two are the
// same and the images never move as a uniform wave.
export function spreadDelays(n: number, p: { spread: number; spreadEase: string }): number[] {
  const at = gsap.utils.distribute({ amount: p.spread, from: 0, ease: p.spreadEase })
  const targets = Array.from({ length: n })
  return targets.map((_, i) => at(i, targets[i], targets))
}

// The stack's image: as tall as half the viewport allows, and never wider than most of it.
export function stackSize(view: View, aspect: number): Size {
  const h = Math.min(view.height * 0.46, (view.width * 0.7) / aspect)
  return { w: h * aspect, h }
}

// Frame f's place in the stack, indexed by frame: one centre, the top images stepping down a little to show the pile's
// edge, each tilted by the seed, frame 01 highest and straight.
export function stackOf(order: readonly number[], view: View, size: Size, seed: number): Box[] {
  const n = order.length
  const random = seeded(seed + 1)
  const boxes: Box[] = new Array(n)
  order.forEach((frame, depth) => {
    const rot = depth === 0 ? 0 : (random() * 2 - 1) * TILT
    boxes[frame] = { x: view.width / 2, y: view.height / 2 + Math.min(depth, STACK_EDGE) * STACK_STEP, w: size.w, h: size.h, rot, z: n - depth }
  })
  return boxes
}

// Frame f's cell in a loose grid over `area`, in reading order from frame 01 at the top left, each image nudged off its
// cell's centre and tilted by the seed. The grid shrinks about the area's centre until every image, tilt included, lies
// inside the area.
export function gridOf(n: number, area: Rect, aspect: number, p: GridParams): GridBox[] {
  const margin = Math.min(area.width, area.height) * 0.06
  const rows = Math.ceil(n / p.columns)
  const cw = (area.width - 2 * margin) / p.columns
  const ch = (area.height - 2 * margin) / rows
  const h = Math.min(ch * 0.86, (cw * 0.86) / aspect)
  const random = seeded(p.seed)
  const jitter = () => random() * 2 - 1
  const grid = Array.from({ length: n }, (_, i) => {
    const cell = { x: area.x + margin + cw * ((i % p.columns) + 0.5), y: area.y + margin + ch * (Math.floor(i / p.columns) + 0.5), w: cw, h: ch }
    const dx = (jitter() * cw * p.scatter) / 100
    const dy = (jitter() * ch * p.scatter) / 100
    return { x: cell.x + dx, y: cell.y + dy, w: h * aspect, h, rot: jitter() * p.rotation, z: n - i, cell }
  })
  const cx = area.x + area.width / 2
  const cy = area.y + area.height / 2
  let k = 1
  for (const b of grid) {
    const t = (b.rot * Math.PI) / 180
    const [cos, sin] = [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))]
    k = Math.min(k, area.width / 2 / (Math.abs(b.x - cx) + (b.w * cos + b.h * sin) / 2), area.height / 2 / (Math.abs(b.y - cy) + (b.w * sin + b.h * cos) / 2))
  }
  if (k === 1) return grid
  const at = (x: number, y: number) => ({ x: cx + (x - cx) * k, y: cy + (y - cy) * k })
  return grid.map((b) => ({ ...b, ...at(b.x, b.y), w: b.w * k, h: b.h * k, cell: { ...at(b.cell.x, b.cell.y), w: b.cell.w * k, h: b.cell.h * k } }))
}

// The outro's grid: the thread's box less the room for the label under it, drawn in toward the view's centre so the
// grid still fits when it breathes out.
export function gridArea(thread: Rect, view: View): Rect {
  const room = { ...thread, height: Math.max(thread.height - GRID_LABEL, 0) }
  const cx = view.width / 2
  const cy = view.height / 2
  const x = cx + (room.x - cx) / BREATH_SCALE
  const y = cy + (room.y - cy) / BREATH_SCALE
  return { x, y, width: room.width / BREATH_SCALE, height: room.height / BREATH_SCALE }
}

export function gatherParams(s: Settings) {
  return {
    seed: s["outro.seed"],
    gatherMs: s["outro.gatherMs"],
    spread: s["outro.spread"],
    spreadEase: s["outro.spreadEase"],
    columns: s["outro.columns"],
    scatter: s["outro.scatter"],
    rotation: s["outro.rotation"],
    gridMs: s["outro.gridMs"],
  }
}

// OT1, OT4: the planes fly from the chat into one stack, frame 01 first, the frames nearest it in the pile next, and
// the bottom of the pile last. After a beat the stack spreads into the grid, frame 01 first again and its neighbours
// in the grid next, and the grid rests there for the tap.
export function gather(o: Gather): GSAPTimeline {
  const p = gatherParams(o.settings)
  const n = o.planes.length
  const order = stackOrder(n, p.seed)
  const stack = stackOf(order, o.view, stackSize(o.view, o.aspect), p.seed)
  const grid = gridOf(n, gridArea(o.area, o.view), o.aspect, p)
  const delays = spreadDelays(n, p)
  const d = p.gatherMs / 1000
  const tl = o.gsap.timeline({ onStart: () => o.moment("gather") })
  if (o.chrome.length) tl.to(o.chrome, { opacity: 0, duration: d * 0.6, ease: "power1.out" }, 0)
  order.forEach((frame, depth) => {
    const plane = o.planes[frame]!
    const b = stack[frame]!
    const at = delays[depth]! / 1000
    plane.z = b.z
    tl.to(plane, { x: b.x, y: b.y, w: b.w, h: b.h, rot: b.rot, radius: 12, duration: d, ease: "power2.inOut" }, at)
    tl.to(plane, { blur: 0.55, duration: d / 2, ease: "sine.in", yoyo: true, repeat: 1 }, at)
  })
  const grid0 = (p.gatherMs + p.spread) / 1000 + HOLD
  tl.call(() => o.moment("grid"), [], grid0)
  o.planes.forEach((plane, i) => {
    const b = grid[i]!
    tl.to(plane, { x: b.x, y: b.y, w: b.w, h: b.h, rot: b.rot, radius: 6, duration: p.gridMs / 1000, ease: "power2.inOut" }, grid0 + delays[i]! / 1000)
  })
  tl.call(() => o.moment("rest"))
  return tl
}

// OT2: the grid breathes like Send while it waits for the tap.
export function breathe(o: Pick<Gather, "gsap" | "settings" | "group">): GSAPTween {
  const half = o.settings["outro.breathMs"] / 2000
  return o.gsap.to(o.group, { scale: BREATH_SCALE, duration: half, ease: "sine.inOut", yoyo: true, repeat: -1 })
}

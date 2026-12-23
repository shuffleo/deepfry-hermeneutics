import { gsap } from "gsap"
import { seeded } from "@/motion/typing"
import type { Settings } from "@/settings/registry"
import type { Box, Group, Plane, Rect } from "./layer"

export type View = { width: number; height: number }
export type Size = { w: number; h: number }
export type Moment = "gather" | "grid" | "cluster" | "rest" | "pan" | "landed"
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
// Room for the "Start Analysis" label under the restored pile.
export const PILE_LABEL = 48
const FAN_ROOM_SCALE = 1.04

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

// A loose pile with the top print askew and the other prints spilling down below it.
export function clusterOf(order: readonly number[], area: Rect, size: Size, seed: number, rotation: number): Box[] {
  const { width, height } = area
  const aspect = size.w / size.h
  const h = Math.min(size.h * 0.6, height * 0.6, (width * 0.6) / aspect, Math.min(width, height) * 0.7 / Math.hypot(aspect, 1))
  const w = h * aspect
  const x = area.x + width / 2
  const y = area.y + height / 2
  const random = seeded(seed + 1)
  const boxes: Box[] = []
  const lean = random() < 0.5 ? -1 : 1
  const tilt = Math.min(rotation, 20)
  order.forEach((frame, i) => {
    const angle = random() * Math.PI * 2
    const reach = Math.sqrt(random()) * 0.24
    const dx = i === 0 ? lean * 0.075 : Math.cos(angle) * reach - lean * 0.025
    const dy = i === 0 ? -0.065 : Math.sin(angle) * reach + 0.035
    boxes[frame] = {
      x: x + dx * w,
      y: y + dy * h,
      w, h,
      rot: i === 0 ? lean * tilt * 0.55 : (random() * 2 - 1) * tilt * 1.05,
      z: order.length - i,
    }
  })
  return boxes
}

// Frame f's cell in a loose grid over `area`, in reading order from frame 01 at the top left, each image nudged off its
// cell's centre and tilted by the seed. The grid shrinks about the area's centre until every image, tilt included, lies
// inside the area.
export function gridOf(n: number, area: Rect, aspect: number, p: GridParams): GridBox[] {
  const margin = Math.min(area.width, area.height) * 0.035
  const rows = Math.ceil(n / p.columns)
  const cw = (area.width - 2 * margin) / p.columns
  const ch = (area.height - 2 * margin) / rows
  const h = Math.min(ch * 0.91, (cw * 0.91) / aspect)
  const random = seeded(p.seed)
  const jitter = () => random() * 2 - 1
  const grid = Array.from({ length: n }, (_, i) => {
    const cell = { x: area.x + margin + cw * ((i % p.columns) + 0.5), y: area.y + margin + ch * (Math.floor(i / p.columns) + 0.5), w: cw, h: ch }
    const dx = (jitter() * cw * Math.min(p.scatter, 8)) / 100
    const dy = (jitter() * ch * Math.min(p.scatter, 8)) / 100
    return { x: cell.x + dx, y: cell.y + dy, w: h * aspect, h, rot: jitter() * Math.min(p.rotation, 4), z: n - i, cell }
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

// The pile's area leaves room for its label and the hover spread.
export function gridArea(thread: Rect, view: View): Rect {
  const room = { ...thread, height: Math.max(thread.height - PILE_LABEL, 0) }
  const cx = view.width / 2
  const cy = view.height / 2
  const x = cx + (room.x - cx) / FAN_ROOM_SCALE
  const y = cy + (room.y - cy) / FAN_ROOM_SCALE
  return { x, y, width: room.width / FAN_ROOM_SCALE, height: room.height / FAN_ROOM_SCALE }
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
    clusterMs: s["outro.clusterMs"],
  }
}

// OT1, OT4: the planes fly from the chat into one stack, frame 01 first, the frames nearest it in the pile next, and
// the bottom of the pile last. The stack spreads into the grid, then the grid folds back into one pile for the tap.
export function gather(o: Gather): GSAPTimeline {
  const p = gatherParams(o.settings)
  const n = o.planes.length
  const order = stackOrder(n, p.seed)
  const size = stackSize(o.view, o.aspect)
  const stack = stackOf(order, o.view, size, p.seed)
  const area = gridArea(o.area, o.view)
  const grid = gridOf(n, area, o.aspect, p)
  const cluster = clusterOf(order, area, size, p.seed, p.rotation)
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
  const cluster0 = grid0 + (p.gridMs + p.spread) / 1000 + 0.35
  tl.call(() => o.moment("cluster"), [], cluster0)
  o.planes.forEach((plane, i) => {
    const { z: _z, ...box } = cluster[i]!
    tl.to(plane, { ...box, radius: 10, duration: p.clusterMs / 1000, ease: "power2.inOut" }, cluster0 + delays[i]! / 1000)
  })
  tl.call(() => o.moment("rest"))
  return tl
}

export function fanPile(motion: typeof gsap, planes: Plane[], order: readonly number[], render: () => void): GSAPTimeline {
  const fan = motion.timeline({ paused: true, onUpdate: render, defaults: { duration: 0.28, ease: "power2.out" } })
  const lead = planes[order[0]!]
  if (!lead) return fan
  const lean = Math.sign(lead.rot) || -1
  fan.to(lead, { x: lead.x + lean * lead.w * 0.09, y: lead.y - lead.h * 0.05, rot: lead.rot + lean * 4 }, 0)
  for (const frame of order.slice(1)) {
    const plane = planes[frame]!
    fan.to(plane, {
      x: plane.x + (plane.x - lead.x) * 0.28,
      y: plane.y + (plane.y - lead.y) * 0.28,
      rot: plane.rot * 1.22,
    }, 0)
  }
  return fan
}

import { gsap } from "gsap"
import { seeded } from "@/motion/typing"
import type { Settings } from "@/settings/registry"
import type { Box, Group, Plane } from "./layer"

export type View = { width: number; height: number }
export type Size = { w: number; h: number }
export type Moment = "gather" | "rest" | "pan" | "landed"

export type Gather = {
  gsap: typeof gsap
  settings: Settings
  view: View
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

// OT1: the frame at each depth of the stack, top first. Frame 01 is always on top, and the other frames lie under it
// in a seeded shuffle, so no run of near-identical early frames shows at the top of the pile.
export function stackOrder(n: number, seed: number): number[] {
  const rest = Array.from({ length: Math.max(n - 1, 0) }, (_, i) => i + 1)
  const random = seeded(seed)
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[rest[i], rest[j]] = [rest[j]!, rest[i]!]
  }
  return n > 0 ? [0, ...rest] : []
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

export function stackParams(s: Settings) {
  return { seed: s["outro.seed"], gatherMs: s["outro.gatherMs"], spread: s["outro.spread"], spreadEase: s["outro.spreadEase"] }
}

// OT1, OT4: the planes fly from the chat into one stack, frame 01 first, the frames nearest it in the pile next, and
// the bottom of the pile last.
export function gather(o: Gather): GSAPTimeline {
  const p = stackParams(o.settings)
  const order = stackOrder(o.planes.length, p.seed)
  const stack = stackOf(order, o.view, stackSize(o.view, o.aspect), p.seed)
  const delays = spreadDelays(order.length, p)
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
  tl.call(() => o.moment("rest"))
  return tl
}

export const BREATH_SCALE = 1.04

// OT2: the stack breathes like Send while it waits for the tap.
export function breathe(o: Pick<Gather, "gsap" | "settings" | "group">): GSAPTween {
  const half = o.settings["outro.breathMs"] / 2000
  return o.gsap.to(o.group, { scale: BREATH_SCALE, duration: half, ease: "sine.inOut", yoyo: true, repeat: -1 })
}

// Touch zoom (ZM1 to ZM9): the stage's View2D under the fingers, past its limits on Apple's rubber band, and the
// motions that carry it on after they lift. Fingers stand in CSS pixels from the frame's top left; views are in
// frame units, as src/model/geometry.ts has them. Pure, so the specs drive it without a browser.
import { cubicBezier, type Ease } from "@/model/ease"
import { FIT, type Point, type View2D } from "@/model/geometry"

export type Size = { w: number; h: number }
export type Finger = { id: number; x: number; y: number }
export type ZoomConfig = { max: number; rubber: number; decel: number; doubleTap: number }
// A tap's time and place: when the first of a pair lifted, and when the second landed.
export type Tap = { at: number; x: number; y: number }
export type Sample = { t: number; x: number; y: number }

// A view this close to fit counts as fit (ZM6).
const FIT_EPS = 1e-3
// The spring that brings the view back inside its limits: critically damped with a 350 ms response, the
// apple-design skill's default UI spring.
const SPRING_MS = 350
const OMEGA = (2 * Math.PI) / SPRING_MS
// A motion has settled once what is left of it moves the picture less than this.
const REST_PX = 0.5
const FRAME_MS = 1000 / 60
// The finger's velocity comes from its moves over this window, and is none once it held still for half of it.
const VELOCITY_MS = 100

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const mix = (a: number, b: number, k: number) => a + (b - a) * k

// ZM4: Apple's rubber band, offset = (1 - 1 / (x × c / d + 1)) × d, for x past the limit and d the size on that axis.
export function rubberband(x: number, d: number, c: number): number {
  const given = (1 - 1 / ((Math.abs(x) * c) / d + 1)) * d
  return x < 0 ? -given : given
}

function unrubber(y: number, d: number, c: number): number {
  const a = Math.min(Math.abs(y), 0.999 * d)
  const x = (d / c) * (1 / (1 - a / d) - 1)
  return y < 0 ? -x : x
}

// How far the centre of the view may sit from the frame's centre at a scale, so the frame always fills the stage.
export const panLimit = (scale: number) => Math.max(0, (1 - 1 / scale) / 2)

// A scale's distance past fit or the cap is measured in stage sizes, so d is 1.
function bandScale(s: number, cfg: ZoomConfig): number {
  if (s > cfg.max) return cfg.max + rubberband(s - cfg.max, 1, cfg.rubber)
  if (s < 1) return 1 - rubberband(1 - s, 1, cfg.rubber)
  return s
}

function unbandScale(s: number, cfg: ZoomConfig): number {
  if (s > cfg.max) return cfg.max + unrubber(s - cfg.max, 1, cfg.rubber)
  if (s < 1) return 1 - unrubber(1 - s, 1, cfg.rubber)
  return s
}

function bandPan(x: number, scale: number, d: number, c: number): number {
  const limit = panLimit(scale)
  const past = Math.abs(x) - limit
  if (past <= 0) return x
  return Math.sign(x) * (limit + rubberband(past * scale * d, d, c) / (scale * d))
}

function unbandPan(x: number, scale: number, d: number, c: number): number {
  const limit = panLimit(scale)
  const past = Math.abs(x) - limit
  if (past <= 0) return x
  return Math.sign(x) * (limit + unrubber(past * scale * d, d, c) / (scale * d))
}

// The view drawn for a raw one, whose pan is already worked out at the drawn scale: past fit, the cap or a pan edge
// it gives on the rubber band.
export function banded(raw: View2D, size: Size, cfg: ZoomConfig): View2D {
  const scale = bandScale(raw.scale, cfg)
  return { scale, x: bandPan(raw.x, scale, size.w, cfg.rubber), y: bandPan(raw.y, scale, size.h, cfg.rubber) }
}

function unbanded(view: View2D, size: Size, cfg: ZoomConfig): View2D {
  return {
    scale: unbandScale(view.scale, cfg),
    x: unbandPan(view.x, view.scale, size.w, cfg.rubber),
    y: unbandPan(view.y, view.scale, size.h, cfg.rubber),
  }
}

// The frame point under a stage point, in a view drawn at `scale` with the pan `pan`.
const frameAt = (p: Point, pan: Point, scale: number, size: Size): Point => ({
  x: 0.5 + pan.x + (p.x / size.w - 0.5) / scale,
  y: 0.5 + pan.y + (p.y / size.h - 0.5) / scale,
})

// The pan that puts frame point `f` under stage point `p` at `scale`.
const panFor = (f: Point, p: Point, scale: number, size: Size): Point => ({
  x: f.x - 0.5 - (p.x / size.w - 0.5) / scale,
  y: f.y - 0.5 - (p.y / size.h - 0.5) / scale,
})

// The fingers on the stage: at most two, the view they hold before the rubber band, and where the gesture stood when
// its fingers last changed (the raw scale, the fingers' spread and the frame point under their midpoint).
export type Touch = {
  readonly fingers: readonly Finger[]
  readonly raw: View2D
  readonly anchor: { scale: number; spread: number; focus: Point } | null
  // ZM6: one finger pans only on a zoomed view. A pinch, and the finger it hands over to, always do.
  readonly pans: boolean
}

const midpoint = (fs: readonly Finger[]): Point => ({
  x: fs.reduce((s, f) => s + f.x, 0) / fs.length,
  y: fs.reduce((s, f) => s + f.y, 0) / fs.length,
})
const spreadOf = (fs: readonly Finger[]) => (fs.length === 2 ? Math.hypot(fs[0]!.x - fs[1]!.x, fs[0]!.y - fs[1]!.y) : 0)

function anchored(t: Touch, fingers: readonly Finger[], size: Size, cfg: ZoomConfig): Touch {
  if (!fingers.length) return { ...t, fingers, anchor: null }
  const focus = frameAt(midpoint(fingers), t.raw, bandScale(t.raw.scale, cfg), size)
  return { ...t, fingers, anchor: { scale: t.raw.scale, spread: spreadOf(fingers), focus } }
}

// A touch that starts from the view on screen, wherever a spring or a tween had it.
export function touchStart(view: View2D, size: Size, cfg: ZoomConfig): Touch {
  return { fingers: [], raw: unbanded(view, size, cfg), anchor: null, pans: view.scale > 1 + FIT_EPS }
}

// A finger lands. A third is ignored for as long as it stays down.
export function press(t: Touch, f: Finger, size: Size, cfg: ZoomConfig): Touch {
  if (t.fingers.length >= 2 || t.fingers.some((g) => g.id === f.id)) return t
  const fingers = [...t.fingers, f]
  return anchored({ ...t, pans: t.pans || fingers.length === 2 }, fingers, size, cfg)
}

// The tracked fingers move. While a finger is down the view follows it 1:1: the scale with the fingers' spread, the
// pan so the frame point under their midpoint stays under it.
export function moveTo(t: Touch, moved: readonly Finger[], size: Size, cfg: ZoomConfig): Touch {
  let changed = false
  const fingers = t.fingers.map((f) => {
    const m = moved.find((g) => g.id === f.id)
    if (!m || (m.x === f.x && m.y === f.y)) return f
    changed = true
    return m
  })
  if (!changed || !t.anchor) return t
  if (!t.pans) return { ...t, fingers }
  const { anchor } = t
  const spread = spreadOf(fingers)
  const scale = anchor.scale * (fingers.length === 2 && anchor.spread > 0 ? spread / anchor.spread : 1)
  const pan = panFor(anchor.focus, midpoint(fingers), bandScale(scale, cfg), size)
  return { ...t, fingers, raw: { scale, ...pan } }
}

// A finger lifts. Lifting one of two hands the gesture to the other without a jump.
export function lift(t: Touch, id: number, size: Size, cfg: ZoomConfig): Touch {
  if (!t.fingers.some((f) => f.id === id)) return t
  return anchored(t, t.fingers.filter((f) => f.id !== id), size, cfg)
}

export const viewOf = (t: Touch, size: Size, cfg: ZoomConfig): View2D => banded(t.raw, size, cfg)

// What the view does once the fingers lift, or on a double tap.
type Axis =
  | { kind: "coast"; p: number; v: number; lo: number; hi: number; rest: number; decel: number }
  | { kind: "spring"; p: number; v: number; to: number; rest: number }

export type Motion =
  | { kind: "settle"; scale: Axis; x: Axis; y: Axis }
  | { kind: "tween"; from: View2D; to: View2D; focus: Point; ms: number; ease: (t: number) => number }

type AxisAt = { p: number; done: boolean }

// Critically damped: e(t) = (e0 + (v0 + ω e0) t) e^(-ωt).
function springAt(a: Extract<Axis, { kind: "spring" }>, t: number): AxisAt {
  const e0 = a.p - a.to
  const b = a.v + OMEGA * e0
  const decay = Math.exp(-OMEGA * t)
  const e = (e0 + b * t) * decay
  const v = (a.v - OMEGA * b * t) * decay
  if (Math.abs(e) < a.rest && Math.abs(v) * FRAME_MS < a.rest) return { p: a.to, done: true }
  return { p: a.to + e, done: false }
}

// ZM9: the velocity falls by `decel` every millisecond, v(t) = v0 d^t; at a limit the spring takes over at the speed
// the coast reached it, so the view runs past the edge and comes back to rest on it.
function coastAt(a: Extract<Axis, { kind: "coast" }>, t: number): AxisAt {
  if (a.v === 0) return { p: a.p, done: true }
  const ln = Math.log(a.decel)
  const travel = -a.v / ln
  const edge = (a.v > 0 ? a.hi : a.lo) - a.p
  if (Math.abs(travel) > Math.abs(edge)) {
    const hit = Math.log(1 + (edge * ln) / a.v) / ln
    if (t >= hit) return springAt({ kind: "spring", p: a.p + edge, v: a.v * Math.pow(a.decel, hit), to: a.p + edge, rest: a.rest }, t - hit)
  }
  const left = travel * Math.pow(a.decel, t)
  if (Math.abs(left) < a.rest) return { p: a.p + travel, done: true }
  return { p: a.p + travel - left, done: false }
}

function axisAt(a: Axis, t: number): AxisAt {
  return a.kind === "coast" ? coastAt(a, t) : springAt(a, t)
}

const onUnit = (f: Point, v: View2D): Point => ({ x: 0.5 + (f.x - 0.5 - v.x) * v.scale, y: 0.5 + (f.y - 0.5 - v.y) * v.scale })

export function motionAt(m: Motion, t: number): { view: View2D; done: boolean } {
  if (m.kind === "settle") {
    const s = axisAt(m.scale, t)
    const x = axisAt(m.x, t)
    const y = axisAt(m.y, t)
    return { view: { scale: s.p, x: x.p, y: y.p }, done: s.done && x.done && y.done }
  }
  if (t >= m.ms) return { view: m.to, done: true }
  // The tapped point moves straight from where it stood to where it lands while the scale eases, so it never swings.
  const k = m.ease(Math.max(0, t) / m.ms)
  const scale = mix(m.from.scale, m.to.scale, k)
  const q0 = onUnit(m.focus, m.from)
  const q1 = onUnit(m.focus, m.to)
  const pan = panFor(m.focus, { x: mix(q0.x, q1.x, k), y: mix(q0.y, q1.y, k) }, scale, { w: 1, h: 1 })
  return { view: { scale, ...pan }, done: false }
}

const spring = (p: number, v: number, to: number, rest: number): Axis => ({ kind: "spring", p, v, to, rest })

// The fingers lift from `view` moving at `velocity` (CSS px per ms), with their midpoint last at `focus`. A scale past
// fit or the cap springs back about that point; otherwise each axis coasts (ZM9), or springs back from past an edge
// (ZM4). Null when the view is already at rest inside its limits.
export function release(view: View2D, velocity: Point, focus: Point | null, size: Size, cfg: ZoomConfig): Motion | null {
  const s = view.scale
  const vx = -velocity.x / (s * size.w)
  const vy = -velocity.y / (s * size.h)
  const to = clamp(s, 1, cfg.max)
  if (to !== s) {
    const at = focus ?? { x: size.w / 2, y: size.h / 2 }
    const pan = panFor(frameAt(at, view, s, size), at, to, size)
    const limit = panLimit(to)
    return {
      kind: "settle",
      scale: spring(s, 0, to, REST_PX / Math.max(size.w, size.h)),
      x: spring(view.x, vx, clamp(pan.x, -limit, limit), REST_PX / (to * size.w)),
      y: spring(view.y, vy, clamp(pan.y, -limit, limit), REST_PX / (to * size.h)),
    }
  }
  const limit = panLimit(s)
  const axis = (p: number, v: number, d: number): Axis => {
    const rest = REST_PX / (s * d)
    // ZM6: at fit there is nothing to pan, so a flick there moves nothing.
    if (limit === 0) return spring(p, 0, 0, rest)
    if (Math.abs(p) > limit) return spring(p, v, clamp(p, -limit, limit), rest)
    return { kind: "coast", p, v, lo: -limit, hi: limit, rest, decel: cfg.decel }
  }
  const m: Motion = { kind: "settle", scale: spring(s, 0, s, 1), x: axis(view.x, vx, size.w), y: axis(view.y, vy, size.h) }
  return motionAt(m, 0).done ? null : m
}

// ZM3: at fit, zoom.doubleTap centred on the tap, as far as the pan limits let it; zoomed, back to fit.
export function doubleTapTarget(view: View2D, tap: Point, size: Size, cfg: ZoomConfig): View2D {
  if (view.scale > 1 + FIT_EPS) return FIT
  const f = frameAt(tap, view, view.scale, size)
  const scale = Math.min(cfg.doubleTap, cfg.max)
  const limit = panLimit(scale)
  return { scale, x: clamp(f.x - 0.5, -limit, limit), y: clamp(f.y - 0.5, -limit, limit) }
}

// From where the view stands to `to` over `ms` on `ease`, keeping frame point `focus` on a straight path.
export function tween(from: View2D, to: View2D, focus: Point, ms: number, ease: Ease): Motion {
  return { kind: "tween", from, to, focus, ms, ease: cubicBezier(ease) }
}

// ZM8: the second tap lands within the window after the first lifted, and within the slop of it.
export function isDoubleTap(first: Tap | null, second: Tap, win: { ms: number; slopPx: number }): boolean {
  return !!first && second.at - first.at <= win.ms && Math.hypot(second.x - first.x, second.y - first.y) <= win.slopPx
}

// The finger's velocity in CSS px per ms over its last moves, or none when it held still before `now`.
export function velocityOf(samples: readonly Sample[], now: number): Point {
  const last = samples.at(-1)
  if (!last || now - last.t > VELOCITY_MS / 2) return { x: 0, y: 0 }
  const first = samples.find((s) => s.t >= last.t - VELOCITY_MS)!
  const dt = last.t - first.t
  return dt > 0 ? { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt } : { x: 0, y: 0 }
}

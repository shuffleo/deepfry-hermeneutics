// The loupe's glass, after magnify-3d (MIT © 2019 Amit Diamant, https://github.com/amitdiamant/magnify-3d).
// The stage's lens pass draws the same profile in GLSL; this is its CPU twin, for tests and hit-testing.
import { FIT, frameToStage, stageToFrame, type Point, type Rect } from "./geometry.ts"
import type { Area } from "./types.ts"

// x, y, r in frame units (r as a share of the frame width), with magnify-3d's exponent.
export type Lens = Area & { exp: number }

// How much the lens magnifies at t, the distance from its centre over its radius: the full zoom across most of the
// glass, falling to 1 at the rim, steeper as the exponent grows.
export function magnification(t: number, zoom: number, exp: number): number {
  return 1 + (zoom - 1) * (1 - Math.pow(Math.min(1, Math.max(0, t)), exp))
}

// The frame point a stage point shows: through the glass inside the lens, as it is outside.
export function lensToFrame(p: Point, lens: Lens, frame: Rect): Point {
  const c = frameToStage(lens, frame, FIT)
  const R = lens.r * frame.w
  const d = Math.hypot(p.x - c.x, p.y - c.y)
  if (d >= R) return stageToFrame(p, frame, FIT)
  const m = magnification(d / R, lens.zoom, lens.exp)
  return stageToFrame({ x: c.x + (p.x - c.x) / m, y: c.y + (p.y - c.y) / m }, frame, FIT)
}

// The stage point inside the lens that shows a frame point, or null when the lens doesn't reach it. A point at
// distance d shows the frame at d / M(d / R), which rises steadily from 0 to R, so bisection inverts it.
export function frameToLens(q: Point, lens: Lens, frame: Rect): Point | null {
  const c = frameToStage(lens, frame, FIT)
  const s = frameToStage(q, frame, FIT)
  const R = lens.r * frame.w
  const dist = Math.hypot(s.x - c.x, s.y - c.y)
  if (dist > R * (1 + 1e-9)) return null
  const target = Math.min(dist, R)
  if (target === 0) return c
  let lo = 0
  let hi = R
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (mid / magnification(mid / R, lens.zoom, lens.exp) < target) lo = mid
    else hi = mid
  }
  const d = (lo + hi) / 2
  return { x: c.x + ((s.x - c.x) * d) / dist, y: c.y + ((s.y - c.y) * d) / dist }
}

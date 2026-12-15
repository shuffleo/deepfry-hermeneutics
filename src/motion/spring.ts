// A damped spring toward a target, stepped by the frame. Motion's useSpring, which Magic UI's number-ticker and
// scroll-based-velocity read their values through, rebuilt for GSAP's ticker: mass 1, `damping` and `stiffness` as
// Motion takes them.
export type SpringConfig = { damping: number; stiffness: number }
export type SpringState = { x: number; v: number }

// Within this of its target and this slow, the spring is at rest and snaps to it.
export const REST = { delta: 0.005, speed: 0.01 }
// Sub-steps no longer than this keep the stiffest spring the pane allows stable.
const STEP_S = 0.001

export function stepSpring(s: SpringState, target: number, dtMs: number, c: SpringConfig): SpringState {
  let { x, v } = s
  let left = Math.max(0, dtMs) / 1000
  while (left > 0) {
    const h = Math.min(STEP_S, left)
    v += (-c.stiffness * (x - target) - c.damping * v) * h
    x += v * h
    left -= h
  }
  return atRest(x, v, target) ? { x: target, v: 0 } : { x, v }
}

export const atRest = (x: number, v: number, target: number) => Math.abs(x - target) < REST.delta && Math.abs(v) < REST.speed

// How long the spring takes from rest to rest across `distance`, in ms.
export function settleMs(c: SpringConfig, distance = 1, frameMs = 1000 / 60): number {
  let s: SpringState = { x: 0, v: 0 }
  let t = 0
  while (!(s.x === distance && s.v === 0) && t < 60_000) {
    s = stepSpring(s, distance, frameMs, c)
    t += frameMs
  }
  return t
}

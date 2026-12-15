// IN21: how fast the thread runs through the fast rounds, and what that does to it. The thread's motion blurs and
// warps with its speed: a still, vertically smeared copy of each image fades in by opacity, and the thread and the
// composer stretch by scaleY and lean by skewY. The blur itself never animates.
export type SpeedConfig = {
  // DL12, and off under reduced motion.
  on: boolean
  from: number
  // Rounds a second at IN12's floor, where the speed reaches 1.
  topPace: number
}

export type Warp = { scaleY: number; skewY: number }

// IN11 holds every field to 3 flashes a second, and each turn the thread runs past a field makes one: its light
// bubble and gap, then its darker image. So the thread runs at most this many turns a second, and a round that comes
// sooner skips a whole turn, which lands every turn where the one before it was.
export const GLIDE_TURNS_PER_S = 2
// From this speed of the thread, in turns a second, its images show only their smeared copies, which the flash check
// reads as still.
export const SMEAR_FULL_TURNS_PER_S = 1

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

// 0 before round `from` and with the speed off, then the ramp's pace against its top, so it rises with the ramp.
export function speedOf(round: number, pace: number, c: SpeedConfig): number {
  if (!c.on || round < c.from) return 0
  return clamp01(pace / c.topPace)
}

// The smeared copies' opacity for the thread's own speed, in turns a second.
export function smearOf(turnsPerS: number, c: Pick<SpeedConfig, "on">): number {
  return c.on ? clamp01(Math.abs(turnsPerS) / SMEAR_FULL_TURNS_PER_S) : 0
}

export function warpOf(speed: number, w: { stretchMax: number; leanMax: number }): Warp {
  const s = clamp01(speed)
  return { scaleY: 1 + (w.stretchMax - 1) * s, skewY: -w.leanMax * s }
}

// The glide, in turns: where the thread is, counting the newest turn's resting place as its round, and how fast it runs.
export type Glide = { at: number; speed: number }
export const GLIDE = {
  cap: GLIDE_TURNS_PER_S,
  // It slows into the newest turn at this many turns a second for each turn it has left, never under `least`.
  gain: 6,
  least: 0.4,
  // Turns a second gained or lost in a second.
  accel: 16,
}

// Fill most of each beat with movement. The flash-limited ceiling remains independent of the tuning multiplier.
export function scrollCap(pace: number, multiplier: number) {
  return Math.min(GLIDE_TURNS_PER_S, Math.max(0.25, pace * 0.9 * multiplier))
}

// One frame of the glide: the thread runs toward the newest turn at most `cap` turns a second, and when it is more than
// a turn behind it skips whole turns at once, `skipped` of them.
export function glideStep(g: Glide, target: number, dtMs: number, o = GLIDE): { glide: Glide; skipped: number } {
  const dt = Math.max(0, dtMs) / 1000
  let at = g.at
  let skipped = 0
  while (target - at > 1) {
    at += 1
    skipped++
  }
  const left = target - at
  const want = left <= 0 ? 0 : Math.min(o.cap, Math.max(o.least, left * o.gain))
  const speed = Math.min(g.speed + o.accel * dt, Math.max(g.speed - o.accel * dt, want))
  at = Math.min(target, at + speed * dt)
  return { glide: { at, speed: at >= target ? 0 : speed }, skipped }
}

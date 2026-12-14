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

// One frame of the glide, in turns: the thread runs toward the newest turn at `cap` turns a second, and when it is
// more than a turn behind it skips one turn at once.
export function glideStep(at: number, target: number, dtMs: number, cap = GLIDE_TURNS_PER_S): { at: number; skipped: boolean } {
  let skipped = false
  let next = at
  while (target - next > 1) {
    next += 1
    skipped = true
  }
  next = Math.min(target, next + (cap * Math.max(0, dtMs)) / 1000)
  return { at: next, skipped }
}

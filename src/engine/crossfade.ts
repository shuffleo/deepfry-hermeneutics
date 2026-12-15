import type { Round } from "@/model/types"

// One still's part of the picture on screen; the weights on screen add up to 1.
export type Share = { round: Round; weight: number }

// MD1: the stage shows one still, or is crossfading from the mix that was on screen when the fade began toward one
// still. Playback, a step, a seek and a shuttle's frames all arrive this way.
export type Crossfade =
  | { tag: "still"; round: Round }
  | { tag: "fading"; from: readonly Share[]; to: Round; startedAt: number; durationMs: number }

// The stage's shader mixes this many stills at most. Seeks that pile up inside one crossfade drop the faintest.
export const MAX_LAYERS = 4

// A weight this small is under half a step of an 8-bit channel.
const FAINT = 1 / 512

export const still = (round: Round): Crossfade => ({ tag: "still", round })

export const targetOf = (c: Crossfade): Round => (c.tag === "still" ? c.round : c.to)

const progress = (c: Extract<Crossfade, { tag: "fading" }>, now: number) =>
  c.durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - c.startedAt) / c.durationMs))

export const done = (c: Crossfade, now: number) => c.tag === "still" || progress(c, now) >= 1

// The shares on screen at `now`, eased (MD2), the frames fading out first and the target last.
export function sharesAt(c: Crossfade, now: number, ease: (t: number) => number): Share[] {
  if (c.tag === "still" || progress(c, now) >= 1) return [{ round: targetOf(c), weight: 1 }]
  const e = ease(progress(c, now))
  const out: Share[] = []
  let target = e
  for (const s of c.from) {
    if (s.round === c.to) target += s.weight * (1 - e)
    else out.push({ round: s.round, weight: s.weight * (1 - e) })
  }
  out.push({ round: c.to, weight: target })
  return out
}

// A new target: a crossfade from whatever is on screen at `now` toward it. The same target carries on as it is.
export function fadeTo(c: Crossfade, to: Round, now: number, durationMs: number, ease: (t: number) => number): Crossfade {
  if (targetOf(c) === to) return c
  if (durationMs <= 0) return still(to)
  const shown = sharesAt(c, now, ease).filter((s) => s.weight >= FAINT)
  const kept = shown.length < MAX_LAYERS ? shown : [...shown].sort((a, b) => b.weight - a.weight).slice(0, MAX_LAYERS - 1)
  const sum = kept.reduce((total, s) => total + s.weight, 0)
  const from = shown.filter((s) => kept.includes(s)).map((s) => ({ round: s.round, weight: s.weight / sum }))
  return { tag: "fading", from, to, startedAt: now, durationMs }
}

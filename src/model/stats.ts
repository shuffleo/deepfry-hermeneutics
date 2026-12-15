import type { Box, Round, StatEvent } from "./types.ts"
import { unreachable } from "./unreachable.ts"

export type Tally = Map<string, { count: number; total: number }>

// minConf is the box floor; boxThr is the run's D_BoxThr, the lowest score the detector kept. Both are required, so
// no caller can forget the threshold a reviewed relabel is held to.
export function tally(stats: readonly StatEvent[], at: Round, minConf: number, boxThr: number): Tally {
  const out: Tally = new Map()
  for (const s of stats) {
    if (s.S_At.round > at || !passes(s, minConf, boxThr)) continue
    const row = out.get(s.S_Label) ?? { count: 0, total: 0 }
    row.total += 1
    if (s.S_At.round === at) row.count += 1
    out.set(s.S_Label, row)
  }
  return out
}

export function seriesOf(stats: readonly StatEvent[], labelId: string, rounds: number, minConf: number, boxThr: number): number[] {
  const out = Array.from({ length: rounds }, () => 0)
  for (const s of stats) {
    if (s.S_Label !== labelId || !passes(s, minConf, boxThr)) continue
    const i = s.S_At.round - 1
    if (i >= 0 && i < rounds) out[i]! += 1
  }
  return out
}

export function boxesAt(stats: readonly StatEvent[], labelId: string, at: Round, minConf: number, boxThr: number): Box[] {
  const out: Box[] = []
  for (const s of stats) {
    if (s.S_Label === labelId && s.S_At.round === at && s.S_Box && passes(s, minConf, boxThr)) out.push(s.S_Box)
  }
  return out
}

// A reviewed relabel has no score for its own label, so it counts as the lowest the run kept: it passes a floor
// only at or below boxThr, and its proposal's S_FromConf never lifts it past a higher one.
function passes(s: StatEvent, minConf: number, boxThr: number) {
  switch (s.S_Src) {
    case "gdino":
      return s.S_Conf !== undefined && s.S_Conf >= minConf
    case "review":
      return minConf <= boxThr
    case "hand":
      return true
    default:
      return unreachable(s.S_Src)
  }
}

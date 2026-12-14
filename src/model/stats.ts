import type { Box, Round, StatEvent } from "./types.ts"

export type Tally = Map<string, { count: number; total: number }>

export function tally(stats: readonly StatEvent[], at: Round, minConf = 0): Tally {
  const out: Tally = new Map()
  for (const s of stats) {
    if (s.S_At.round > at || !passes(s, minConf)) continue
    const row = out.get(s.S_Label) ?? { count: 0, total: 0 }
    row.total += 1
    if (s.S_At.round === at) row.count += 1
    out.set(s.S_Label, row)
  }
  return out
}

export function seriesOf(stats: readonly StatEvent[], labelId: string, rounds: number, minConf = 0): number[] {
  const out = Array.from({ length: rounds }, () => 0)
  for (const s of stats) {
    if (s.S_Label !== labelId || !passes(s, minConf)) continue
    const i = s.S_At.round - 1
    if (i >= 0 && i < rounds) out[i]! += 1
  }
  return out
}

export function boxesAt(stats: readonly StatEvent[], labelId: string, at: Round, minConf = 0): Box[] {
  const out: Box[] = []
  for (const s of stats) {
    if (s.S_Label === labelId && s.S_At.round === at && s.S_Box && passes(s, minConf)) out.push(s.S_Box)
  }
  return out
}

function passes(s: StatEvent, minConf: number) {
  return s.S_Conf === undefined || s.S_Conf >= minConf
}

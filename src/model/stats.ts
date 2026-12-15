import { labelText } from "./labels.ts"
import type { PlayerState } from "./player.ts"
import { anchorAt, startOf, type Timeline } from "./timeline.ts"
import { unreachable } from "./unreachable.ts"
import type { Box, Ms, Round, StatEvent, StatLabel } from "./types.ts"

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

export type BboxShow = "labels" | "tags" | "all"
export type Drawn = { label: StatLabel; box: Box }

// ST2: Leo's labels, the RAM++ tags, or both.
export function showsLabel(label: Pick<StatLabel, "L_Src">, show: BboxShow): boolean {
  switch (show) {
    case "labels":
      return label.L_Src !== "ram"
    case "tags":
      return label.L_Src === "ram"
    case "all":
      return true
    default:
      return unreachable(show)
  }
}

// ST1, ST2: every box BBOX draws on a frame, in the labels' order.
export function bboxesOn(labels: readonly StatLabel[], stats: readonly StatEvent[], at: Round, show: BboxShow, minConf: number, boxThr: number): Drawn[] {
  return labels.filter((l) => showsLabel(l, show)).flatMap((label) => boxesAt(stats, label.L_Id, at, minConf, boxThr).map((box) => ({ label, box })))
}

// ST6: what BBOX shows, for a polite status line.
export function bboxStatus(drawn: readonly Drawn[], at: Round): string {
  if (drawn.length === 0) return `No boxes on frame ${at}.`
  const counts = new Map<string, { label: StatLabel; n: number }>()
  for (const { label } of drawn) {
    const row = counts.get(label.L_Id)
    if (row) row.n++
    else counts.set(label.L_Id, { label, n: 1 })
  }
  const parts = [...counts.values()].map(({ label, n }) => `${n} ${labelText(label)}`)
  return `${drawn.length} ${drawn.length === 1 ? "box" : "boxes"} on frame ${at}: ${parts.join(", ")}.`
}

// ST3, after Leo: the frame whose boxes BBOX draws, the one the stage shows whole, or 0 while it shows none whole.
// Playing, that is the frame under the playhead once the crossfade to it has run, fadeMs after its start; at rest, the
// frame under the playhead wherever it stopped; while a scrub, settle or shuttle carries the playhead, only a frame it
// stands exactly on.
export function boxedRound(tl: Timeline, state: PlayerState["tag"], at: Ms, fadeMs: number): number {
  const a = anchorAt(tl, at)
  switch (state) {
    case "playing":
      return at - startOf(tl, a.round) >= fadeMs ? a.round : 0
    case "paused":
    case "ended":
      return a.round
    case "scrubbing":
    case "settling":
    case "shuttling":
      return a.pos === 0 ? a.round : 0
    case "loading":
      return 0
    default:
      return unreachable(state)
  }
}

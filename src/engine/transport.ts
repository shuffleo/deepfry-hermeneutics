import { isRunning, type PlayerState } from "@/model/player"
import { anchorAt, type Timeline } from "@/model/timeline"
import type { Ms } from "@/model/types"
import type { TransportEvent } from "./player"

const scrubs = (s: PlayerState) => s.tag === "scrubbing" || s.tag === "settling" || s.tag === "shuttling"

// A shuttle's signed rate; every other scrub reports 0.
const rateOf = (s: PlayerState) => (s.tag === "shuttling" ? s.dir * s.rate : 0)

// The playhead jumped with no scrub between, as a step or a reduced-motion tap does. The reducer returns the same
// state object when nothing changed, so a new playing state is a restart from somewhere else.
function cut(prev: PlayerState, next: PlayerState) {
  if (prev.tag === "paused" && next.tag === "paused") return prev.at !== next.at
  if (prev.tag === "playing" && next.tag === "playing") return prev !== next
  return prev.tag === "ended" && next.tag === "paused"
}

// The transport events one state change implies, at the playhead position after it. A shuttle reports its rate as
// it passes each whole multiple, not every frame.
export function transportEvents(prev: PlayerState, next: PlayerState, at: Ms, tl: Timeline): TransportEvent[] {
  const was = isRunning(prev)
  const is = isRunning(next)
  const out: TransportEvent[] = []
  const anchor = () => anchorAt(tl, at)
  if (!scrubs(prev) && scrubs(next)) out.push({ type: "scrub-start", at, anchor: anchor(), rate: rateOf(next) })
  else if (next.tag === "shuttling" && Math.round(rateOf(prev)) !== Math.round(rateOf(next))) out.push({ type: "rate", at, anchor: anchor(), rate: rateOf(next) })
  if (cut(prev, next)) out.push({ type: "seek", at, anchor: anchor(), rate: is ? 1 : 0 })
  if (was !== is) out.push(is ? { type: "play", at, anchor: anchor(), rate: 1 } : { type: next.tag === "ended" ? "ended" : "pause", at, anchor: anchor(), rate: 0 })
  if (scrubs(prev) && !scrubs(next)) out.push({ type: "scrub-end", at, anchor: anchor(), rate: is ? 1 : 0 })
  return out
}

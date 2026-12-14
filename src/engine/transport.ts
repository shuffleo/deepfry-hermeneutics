import { isRunning, type PlayerState } from "@/model/player"
import { anchorAt, type Timeline } from "@/model/timeline"
import type { Ms } from "@/model/types"
import type { TransportEvent } from "./player"

const scrubs = (s: PlayerState) => s.tag === "scrubbing" || s.tag === "settling"

// The transport events one state change implies, at the playhead position after it.
export function transportEvents(prev: PlayerState, next: PlayerState, at: Ms, tl: Timeline): TransportEvent[] {
  const was = isRunning(prev)
  const is = isRunning(next)
  const out: TransportEvent[] = []
  const anchor = () => anchorAt(tl, at)
  if (!scrubs(prev) && scrubs(next)) out.push({ type: "scrub-start", at, anchor: anchor(), rate: 0 })
  if (was !== is) out.push(is ? { type: "play", at, anchor: anchor(), rate: 1 } : { type: next.tag === "ended" ? "ended" : "pause", at, anchor: anchor(), rate: 0 })
  if (scrubs(prev) && !scrubs(next)) out.push({ type: "scrub-end", at, anchor: anchor(), rate: is ? 1 : 0 })
  return out
}

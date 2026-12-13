import { isRunning, type PlayerState } from "@/model/player"
import { anchorAt, type Timeline } from "@/model/timeline"
import type { Ms } from "@/model/types"
import type { TransportEvent } from "./player"

// The transport events one state change implies, at the playhead position after it.
export function transportEvents(prev: PlayerState, next: PlayerState, at: Ms, tl: Timeline): TransportEvent[] {
  const was = isRunning(prev)
  const is = isRunning(next)
  if (was === is) return []
  const anchor = anchorAt(tl, at)
  if (is) return [{ type: "play", at, anchor, rate: 1 }]
  return [{ type: next.tag === "ended" ? "ended" : "pause", at, anchor, rate: 0 }]
}

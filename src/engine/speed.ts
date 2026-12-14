import { cubicBezier, type Ease } from "@/model/ease"
import type { SkimConfig } from "@/model/skim"
import { ms, type Ms } from "@/model/types"
import { unreachable } from "@/model/unreachable"
import type { PlayerSnapshot } from "./player"

export type LeaveStyle = { leave: SkimConfig["leave"]; leaveMs: number; ease: Ease }

// The position the stage draws: the skim while one shows, the way back to the playhead when skim.leave is scrub,
// and otherwise the playhead.
export function shownAt(snap: PlayerSnapshot, style: LeaveStyle, now: number): Ms {
  const skim = snap.skim
  if (!skim) return snap.at
  switch (skim.tag) {
    case "on":
      return skim.at
    case "leaving": {
      if (style.leave !== "scrub" || style.leaveMs <= 0) return snap.at
      const p = Math.min(1, Math.max(0, (now - skim.startedAt) / style.leaveMs))
      return ms(skim.from + (snap.at - skim.from) * cubicBezier(style.ease)(p))
    }
    default:
      return unreachable(skim)
  }
}

const SPEED_WINDOW_MS = 100

// Frames per second the shown position crosses, over the last 100 ms (TL5).
export function createSpeed(): (now: number, axis: number) => number {
  const samples: { now: number; axis: number }[] = []
  return (now, axis) => {
    samples.push({ now, axis })
    while (samples[0]!.now < now - SPEED_WINDOW_MS) samples.shift()
    const first = samples[0]!
    return now > first.now ? (Math.abs(axis - first.axis) / (now - first.now)) * 1000 : 0
  }
}

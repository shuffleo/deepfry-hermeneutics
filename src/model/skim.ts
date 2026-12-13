import type { Ms } from "./types.ts"
import { unreachable } from "./unreachable.ts"

// Fine pointers only. A skim never changes PlayerState.
export type Skim = { tag: "off" } | { tag: "on"; at: Ms } | { tag: "leaving"; from: Ms; startedAt: number }

export type SkimEvent = { type: "MOVE"; at: Ms } | { type: "LEAVE"; now: number } | { type: "TICK"; now: number } | { type: "CANCEL" }

export type SkimConfig = {
  enabled: boolean
  leave: "fade" | "scrub" | "cut"
  leaveMs: number
  whilePlaying: "preview" | "off"
}

const OFF: Skim = { tag: "off" }

export function skim(s: Skim, e: SkimEvent, cfg: SkimConfig, playing: boolean): Skim {
  switch (e.type) {
    case "MOVE":
      if (!cfg.enabled || (playing && cfg.whilePlaying === "off")) return s.tag === "off" ? s : OFF
      return s.tag === "on" && s.at === e.at ? s : { tag: "on", at: e.at }
    case "LEAVE":
      if (s.tag !== "on") return s
      return cfg.leave === "cut" || cfg.leaveMs <= 0 ? OFF : { tag: "leaving", from: s.at, startedAt: e.now }
    case "TICK":
      return s.tag === "leaving" && e.now - s.startedAt >= cfg.leaveMs ? OFF : s
    case "CANCEL":
      return s.tag === "off" ? s : OFF
    default:
      return unreachable(e)
  }
}

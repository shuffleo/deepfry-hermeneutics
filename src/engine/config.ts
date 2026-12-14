import type { PlayerConfig } from "@/model/player"
import type { Settings } from "@/settings/registry"

export function playerConfig(s: Readonly<Settings>): PlayerConfig {
  return {
    tapBaseMs: s["scrub.tapBaseMs"],
    tapPerFrameMs: s["scrub.tapPerFrameMs"],
    tapMaxMs: s["scrub.tapMaxMs"],
    tapEase: s["scrub.tapEase"],
    settleMs: s["scrub.settleMs"],
    resume: s["scrub.resume"],
    loop: s["play.loop"],
    minRate: s["shuttle.minRate"],
    maxRate: s["shuttle.maxRate"],
    rampMs: s["shuttle.rampMs"],
    release: s["shuttle.release"],
  }
}

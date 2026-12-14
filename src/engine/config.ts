import type { PlayerConfig } from "@/model/player"
import type { SkimConfig } from "@/model/skim"
import type { Settings } from "@/settings/registry"

export function playerConfig(s: Readonly<Settings>, reducedMotion = false): PlayerConfig {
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
    reducedMotion,
  }
}

export function skimConfig(s: Readonly<Settings>, reducedMotion = false): SkimConfig {
  return {
    enabled: s["skim.enabled"],
    leave: reducedMotion ? "cut" : s["skim.leave"],
    leaveMs: s["skim.leaveMs"],
    whilePlaying: s["skim.whilePlaying"],
  }
}

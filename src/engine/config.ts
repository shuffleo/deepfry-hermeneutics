import type { PlayerConfig } from "@/model/player"
import type { SkimConfig } from "@/model/skim"
import type { Settings } from "@/settings/registry"
import type { ScrubMotion, ScrubSource } from "./player"

const LINEAR = [0, 0, 1, 1] as const

// The analyzer's: taps are seeks, playback carries on through them, and nothing skims.
export const NO_SCRUB: ScrubMotion = {
  race: null,
  settleMs: 0,
  resume: true,
  skim: { enabled: false, leave: "cut", leaveMs: 0, whilePlaying: "off" },
  skimEnterMs: 0,
}

export const noScrub: ScrubSource = { get: () => NO_SCRUB, subscribe: () => () => {} }

export function playerConfig(s: Readonly<Settings>, motion: Readonly<ScrubMotion>, reducedMotion = false): PlayerConfig {
  const race = motion.race
  return {
    tap: race ? "race" : "seek",
    tapBaseMs: race?.baseMs ?? 0,
    tapPerFrameMs: race?.perFrameMs ?? 0,
    tapMaxMs: race?.maxMs ?? 0,
    tapEase: race?.ease ?? LINEAR,
    settleMs: motion.settleMs,
    resume: motion.resume,
    loop: s["play.loop"],
    minRate: s["shuttle.minRate"],
    maxRate: s["shuttle.maxRate"],
    rampMs: s["shuttle.rampMs"],
    release: s["shuttle.release"],
    reducedMotion,
  }
}

export function skimConfig(motion: Readonly<ScrubMotion>, reducedMotion = false): SkimConfig {
  return { ...motion.skim, leave: reducedMotion ? "cut" : motion.skim.leave }
}

// MD1: every change of frame on the stage crossfades over image.fadeMs, or over AX1's fade under reduced motion.
export function fadeMs(s: Readonly<Settings>, reducedMotion: boolean): number {
  return reducedMotion ? s["a11y.reducedFadeMs"] : s["image.fadeMs"]
}

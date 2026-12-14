import type { SettingKey } from "../registry.ts"

export const wired = [
  "reel.snap",
  "scrub.settleMs",
  "scrub.idleMs",
  "scrub.tapBaseMs",
  "scrub.tapPerFrameMs",
  "scrub.tapMaxMs",
  "scrub.tapEase",
  "scrub.wheelPxPerFrame",
  "scrub.resume",
  "skim.enabled",
  "skim.enterMs",
  "skim.leave",
  "skim.leaveMs",
  "skim.whilePlaying",
  "scrub.thumbAboveFps",
  "look.skimmer",
  "a11y.reducedFadeMs",
] as const satisfies readonly SettingKey[]

import type { SettingKey } from "../registry.ts"

export const wired = [
  "about.pauses",
  "about.openMs",
  "about.closeMs",
  "delight.morph",
  "delight.morphOvershoot",
  "delight.morphFadeMs",
  "delight.scramble",
  "delight.scrambleMs",
  "delight.scrambleLetters",
  "delight.scrambleOffsetMs",
  "a11y.reducedFadeMs",
] as const satisfies readonly SettingKey[]

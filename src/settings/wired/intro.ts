import type { SettingKey } from "../registry.ts"

export const wired = [
  "intro.typeCps",
  "intro.typeJitter",
  "intro.typePunctMs",
  "intro.typeSeed",
  "intro.caretStyle",
  "intro.caretMs",
  "intro.breathMs",
  "intro.glowMax",
  "intro.revealMs",
  "intro.revealBlurPx",
  "intro.everyVisit",
  "intro.scheme",
  "intro.autoTypeUntil",
  "intro.ramp",
  "intro.minIntervalMs",
  "delight.typing",
  "delight.glow",
  "delight.glowMode",
  "delight.glowBlurPx",
  "a11y.reducedFadeMs",
] as const satisfies readonly SettingKey[]

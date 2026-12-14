import type { SettingKey } from "../registry.ts"

// OT1 to OT5: the stack, its breath, the pan and the short pan.
export const wired = [
  "outro.seed",
  "outro.breathMs",
  "outro.panMs",
  "outro.panEase",
  "outro.gatherMs",
  "outro.spread",
  "outro.spreadEase",
  "outro.skipPanMs",
] as const satisfies readonly SettingKey[]

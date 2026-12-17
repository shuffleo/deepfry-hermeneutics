import type { SettingKey } from "../registry.ts"

// OT1 to OT5: the stack, the grid, the pan and the skip crossfade.
export const wired = [
  "outro.seed",
  "outro.panMs",
  "outro.panEase",
  "outro.gatherMs",
  "outro.spread",
  "outro.spreadEase",
  "outro.gridMs",
  "outro.clusterMs",
  "outro.columns",
  "outro.scatter",
  "outro.rotation",
  "outro.skipPanMs",
] as const satisfies readonly SettingKey[]

import type { SettingKey } from "../registry.ts"

// OT1 to OT5: the stack, the grid and its breath, the pan and the short pan.
export const wired = [
  "outro.seed",
  "outro.breathMs",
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

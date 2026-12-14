import type { SettingKey } from "../registry.ts"

// OT1, OT4 and stack-grid's OT6 and OT7. The other variants' rows join with their variants in pr-14.
export const wired = [
  "outro.variant",
  "outro.pace",
  "outro.stack-grid.columns",
  "outro.stack-grid.scatter",
  "outro.stack-grid.rotation",
  "outro.stack-grid.seed",
  "outro.stack-grid.gridMs",
  "outro.stack-grid.clusterMs",
  "outro.stack-grid.dealMs",
  "outro.stack-grid.spread",
  "outro.stack-grid.spreadEase",
] as const satisfies readonly SettingKey[]

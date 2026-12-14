import type { SettingKey } from "../registry.ts"

export const wired = [
  "layout.splitMinW",
  "layout.splitMinAspect",
  "layout.padTop",
  "layout.pad",
  "layout.cardGap",
  "layout.panelW",
  "layout.topBarH",
  "layout.wheelRowH",
  "layout.chartMinH",
  "look.playhead",
] as const satisfies readonly SettingKey[]

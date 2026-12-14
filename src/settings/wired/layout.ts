import type { SettingKey } from "../registry.ts"

export const wired = [
  "layout.phoneMaxW",
  "layout.shortMaxH",
  "layout.phone.stageMaxH",
  "layout.panel.minW",
  "layout.panel.vw",
  "layout.panel.maxW",
  "layout.topBarH.phone",
  "layout.topBarH.wide",
  "layout.transportH.phone",
  "layout.transportH.wide",
  "look.playhead",
] as const satisfies readonly SettingKey[]

import type { SettingKey } from "../registry.ts"

export const wired = [
  "panel.follow",
  "stats.segments",
  "stats.tweenMs",
  "stats.measure",
  "overlay.strokePx",
  "overlay.fill",
  "overlay.chips",
  "delight.vaul",
  "delight.vaulHalf",
  "delight.vaulFull",
  "delight.blur",
  "delight.blurHeight",
  "delight.blurMaxPx",
  "delight.tabHighlight",
  "delight.tabMs",
  "delight.tabOvershoot",
] as const satisfies readonly SettingKey[]

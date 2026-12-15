import type { SettingKey } from "../registry.ts"

// Zoom on phones and tablets (ZM2 to ZM4, ZM8, ZM9), live from pr-10.
export const wired = [
  "zoom.max",
  "zoom.doubleTap",
  "zoom.animMs",
  "zoom.ease",
  "zoom.rubber",
  "zoom.decel",
  "zoom.doubleTapMs",
  "zoom.doubleTapSlopPx",
] as const satisfies readonly SettingKey[]

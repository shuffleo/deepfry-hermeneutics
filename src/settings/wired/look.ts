import type { SettingKey } from "../registry.ts"

export const wired = [
  "look.keyL",
  "look.keyC",
  "look.keyH",
  "look.accent",
  "look.minTarget",
  "look.font",
  "look.typeScale",
  "look.activeRow",
] as const satisfies readonly SettingKey[]

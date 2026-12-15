import type { SettingKey } from "../registry.ts"

export const wired = [
  "play.touchKey",
  "hold.ms",
  "shuttle.minRate",
  "shuttle.maxRate",
  "shuttle.rampMs",
  "shuttle.release",
] as const satisfies readonly SettingKey[]

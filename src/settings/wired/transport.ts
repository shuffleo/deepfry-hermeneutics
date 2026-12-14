import type { SettingKey } from "../registry.ts"

export const wired = [
  "hold.ms",
  "shuttle.minRate",
  "shuttle.maxRate",
  "shuttle.rampMs",
  "shuttle.release",
  "timeline.kind",
  "pagewheel.repeatMs",
] as const satisfies readonly SettingKey[]

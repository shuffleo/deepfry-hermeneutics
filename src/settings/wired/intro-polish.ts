import type { SettingKey } from "../registry.ts"

export const wired = [
  "intro.autoTypeSpeed",
  "intro.loaderMs",
  "intro.flipMs",
  "intro.rowScale",
  "intro.rowMs",
  "intro.radius",
  "intro.fastScrollMs",
  "intro.finalPauseMs",
  "intro.chromeFadeMs",
  "intro.motionBlur",
  "intro.thinkMs",
  "intro.thinkAutoMs",
  "delight.thinking",
  "delight.rows",
  "delight.speedBlur",
] as const satisfies readonly SettingKey[]

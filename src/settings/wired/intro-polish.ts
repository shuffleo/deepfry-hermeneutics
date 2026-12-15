import type { SettingKey } from "../registry.ts"

export const wired = [
  "intro.autoTypeSpeed",
  "intro.loaderMs",
  "intro.flipMs",
  "intro.rowScale",
  "intro.rowMs",
  "intro.radius",
  "intro.speedFrom",
  "intro.scrollSpeed",
  "intro.motionBlur",
  "intro.stretchMax",
  "intro.leanMax",
  "intro.thinkMs",
  "intro.thinkAutoMs",
  "delight.thinking",
  "delight.rows",
  "delight.speedBlur",
] as const satisfies readonly SettingKey[]

import type { SettingKey } from "../registry.ts"

export const wired = [
  "intro.tickerDamping",
  "intro.tickerStiffness",
  "intro.tickerRisePx",
  "intro.tickerInMs",
  "intro.loaderMs",
  "intro.flipMs",
  "intro.rowScale",
  "intro.rowMs",
  "intro.radius",
  "intro.speedFrom",
  "intro.stretchMax",
  "intro.leanMax",
  "intro.thinkMs",
  "intro.thinkAutoMs",
  "delight.ticker",
  "delight.thinking",
  "delight.rows",
  "delight.speedBlur",
] as const satisfies readonly SettingKey[]

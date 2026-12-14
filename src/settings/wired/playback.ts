import type { SettingKey } from "../registry.ts"

export const wired = [
  "play.loop",
  "image.style",
  "image.pushScale",
  "image.displaceAmt",
  "image.ease",
  "decode.radius.touch",
  "decode.radius.desktop",
  "decode.recent.touch",
  "decode.recent.desktop",
] as const satisfies readonly SettingKey[]

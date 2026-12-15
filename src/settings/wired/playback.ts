import type { SettingKey } from "../registry.ts"

export const wired = [
  "play.loop",
  "play.frameMs",
  "image.fadeMs",
  "image.ease",
  "decode.radius.touch",
  "decode.radius.desktop",
  "decode.recent.touch",
  "decode.recent.desktop",
] as const satisfies readonly SettingKey[]

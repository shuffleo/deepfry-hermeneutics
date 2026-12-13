import type { SettingKey } from "../registry.ts"

export const wired = ["look.keyL", "look.keyC", "look.keyH", "look.minTarget"] as const satisfies readonly SettingKey[]

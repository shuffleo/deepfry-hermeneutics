import type { SettingKey } from "../registry.ts"

export const wired = ["record.public", "record.doubleTapMs"] as const satisfies readonly SettingKey[]

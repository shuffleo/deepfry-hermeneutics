import type { SettingKey } from "../registry.ts"

export const wired = ["dev.statsCorner", "dev.paneSide", "dev.paneOpen"] as const satisfies readonly SettingKey[]

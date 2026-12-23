import { rows } from "../rows/vcr.ts"
import type { SettingKey } from "../registry.ts"

export const wired = Object.keys(rows) as SettingKey[]

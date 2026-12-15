import { validateValue } from "./file.ts"
import type { SettingKey, Settings } from "./registry.ts"

// Query parameters that open a variant directly. The store applies them only with ?devmode=true. The page wheel was
// the last (?timeline=pagewheel); it is the only timeline now, and the list waits for the next variant.
const PARAMS: Partial<Record<string, SettingKey>> = {}

export function urlSettings(search: string): Partial<Settings> {
  const query = new URLSearchParams(search)
  const out: Partial<Record<SettingKey, unknown>> = {}
  for (const [param, key] of Object.entries(PARAMS)) {
    const value = query.get(param)
    if (key && value !== null && validateValue(key, value) === null) out[key] = value
  }
  return out as Partial<Settings>
}

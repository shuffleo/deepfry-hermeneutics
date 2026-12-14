import { validateValue } from "./file.ts"
import type { SettingKey, Settings } from "./registry.ts"

// Query parameters that open a variant directly, as ?timeline=pagewheel does. The store applies them only with
// ?devmode=true.
const PARAMS = { timeline: "timeline.kind" } as const satisfies Record<string, SettingKey>

export function urlSettings(search: string): Partial<Settings> {
  const query = new URLSearchParams(search)
  const out: Partial<Record<SettingKey, unknown>> = {}
  for (const [param, key] of Object.entries(PARAMS)) {
    const value = query.get(param)
    if (value !== null && validateValue(key, value) === null) out[key] = value
  }
  return out as Partial<Settings>
}

import defaultsJson from "./defaults.json" with { type: "json" }
import { registry, SETTING_KEYS, type SettingKey, type Settings } from "./registry.ts"
import type { Entry } from "./spec.ts"

export const SCHEMA = 1

export type SettingsFile = { schema: typeof SCHEMA; exportedAt: string; values: Settings; changed: SettingKey[] }
export type Parsed = { ok: true; values: Partial<Settings> } | { ok: false; errors: string[] }
export type Change = { key: SettingKey; decision: string; label: string; from: unknown; to: unknown }

const HEX = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/

export function isSettingKey(key: string): key is SettingKey {
  return Object.hasOwn(registry, key)
}

export function entryOf(key: SettingKey): Entry {
  return registry[key]
}

export function validateValue(key: SettingKey, value: unknown): string | null {
  return validateEntry(key, entryOf(key), value)
}

// One value against its row, for the register's rows and for rows kept outside it, as the demo's are.
export function validateEntry(key: string, e: Entry, value: unknown): string | null {
  switch (e.kind) {
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) return `${key}: expected a number, got ${show(value)}`
      if (value < e.min) return `${key}: ${value} is below the minimum ${e.min}`
      if (value > e.max) return `${key}: ${value} is above the maximum ${e.max}`
      return null
    case "boolean":
      return typeof value === "boolean" ? null : `${key}: expected true or false, got ${show(value)}`
    case "option":
      return typeof value === "string" && e.options.includes(value) ? null : `${key}: ${show(value)} is not one of ${e.options.join(", ")}`
    case "color":
      return typeof value === "string" && HEX.test(value) ? null : `${key}: ${show(value)} is not a #rrggbb color`
    case "ease": {
      const ok =
        Array.isArray(value) &&
        value.length === 4 &&
        value.every((n) => typeof n === "number" && Number.isFinite(n)) &&
        value[0] >= 0 &&
        value[0] <= 1 &&
        value[2] >= 0 &&
        value[2] <= 1
      return ok ? null : `${key}: expected four numbers with x1 and x2 in 0..1`
    }
    case "readonly":
      return value === e.default ? null : `${key}: read-only, stays ${show(e.default)}`
    default:
      return unhandled(e)
  }
}

export function parseSettingsFile(json: unknown): Parsed {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return { ok: false, errors: ["the file is not a settings object"] }
  const file = json as Record<string, unknown>
  if (file.schema !== SCHEMA) return { ok: false, errors: [`schema: expected ${SCHEMA}, got ${show(file.schema)}`] }
  const raw = file.values
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { ok: false, errors: ["values: expected an object of settings"] }
  const errors: string[] = []
  const values: Partial<Record<SettingKey, unknown>> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!isSettingKey(key)) {
      errors.push(`${key}: not a setting`)
      continue
    }
    const problem = validateValue(key, value)
    if (problem) errors.push(problem)
    else values[key] = copy(value)
  }
  return errors.length ? { ok: false, errors } : { ok: true, values: values as Partial<Settings> }
}

export function parseSettingsText(text: string): Parsed {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (err) {
    return { ok: false, errors: [`not JSON: ${err instanceof Error ? err.message : String(err)}`] }
  }
  return parseSettingsFile(json)
}

// Each row's default from its file under rows/.
export const ROW_DEFAULTS: Readonly<Settings> = Object.freeze(
  Object.fromEntries(SETTING_KEYS.map((k) => [k, copy(registry[k].default)])) as Settings,
)

// defaults.json holds only the values Leo saved; each one overrides its row's default.
export function overRowDefaults(saved: Partial<Settings>): Settings {
  return ordered({ ...ROW_DEFAULTS, ...saved })
}

function readDefaults(): Settings {
  const parsed = parseSettingsFile(defaultsJson)
  if (!parsed.ok) throw new Error(`src/settings/defaults.json is invalid:\n${parsed.errors.join("\n")}`)
  return overRowDefaults(parsed.values)
}

export const DEFAULTS: Readonly<Settings> = Object.freeze(readDefaults())

export function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => x === b[i])
  return a === b
}

export function changedKeys(values: Settings, base: Readonly<Settings> = DEFAULTS): SettingKey[] {
  return SETTING_KEYS.filter((k) => !sameValue(values[k], base[k]))
}

export function exportSettings(values: Settings, now = new Date()): SettingsFile {
  return { schema: SCHEMA, exportedAt: now.toISOString(), values: ordered(values), changed: changedKeys(values) }
}

export function exportFileName(now = new Date()): string {
  return `hk-maxxing-settings-${now.toISOString().slice(0, 10)}.json`
}

export function diffSettings(before: Readonly<Settings>, after: Readonly<Settings>): Change[] {
  return SETTING_KEYS.filter((k) => !sameValue(before[k], after[k])).map((key) => {
    const e = entryOf(key)
    return { key, decision: e.decision, label: e.label, from: before[key], to: after[key] }
  })
}

export function formatChange(c: Change): string {
  return `${c.decision} ${c.label} (${c.key}): ${show(c.from)} → ${show(c.to)}`
}

// Writes only the values that differ from their row's default.
export function defaultsFileText(values: Readonly<Settings>): string {
  const lines = changedKeys(values as Settings, ROW_DEFAULTS).map((k) => `    ${JSON.stringify(k)}: ${inline(values[k])}`)
  const body = lines.length ? `{\n${lines.join(",\n")}\n  }` : "{}"
  return `{\n  "schema": ${SCHEMA},\n  "values": ${body}\n}\n`
}

export type Applied = { ok: true; values: Settings; changes: Change[]; text: string } | { ok: false; errors: string[] }

// Shared by `pnpm settings:import` and the dev server's "Save as defaults". base is the defaults in force: the row
// defaults with defaults.json over them.
export function applySettingsFile(base: Readonly<Settings>, json: unknown): Applied {
  const parsed = parseSettingsFile(json)
  if (!parsed.ok) return parsed
  const values = ordered({ ...base, ...parsed.values })
  return { ok: true, values, changes: diffSettings(base, values), text: defaultsFileText(values) }
}

function ordered(values: Readonly<Settings>): Settings {
  const out = {} as Record<SettingKey, unknown>
  for (const k of SETTING_KEYS) out[k] = values[k]
  return out as Settings
}

function copy(v: unknown) {
  return Array.isArray(v) ? [...v] : v
}

function inline(v: unknown) {
  return Array.isArray(v) ? `[${v.map((n) => JSON.stringify(n)).join(", ")}]` : JSON.stringify(v)
}

function show(v: unknown) {
  if (typeof v === "number" && !Number.isFinite(v)) return String(v)
  if (v === undefined) return "nothing"
  return Array.isArray(v) ? `[${v.join(", ")}]` : JSON.stringify(v)
}

function unhandled(x: never): never {
  throw new Error(`unhandled setting kind ${JSON.stringify(x)}`)
}

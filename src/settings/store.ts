import { useSyncExternalStore } from "react"
import { devFlag } from "../dev/flag.ts"
import { changedKeys, DEFAULTS, isSettingKey, validateValue } from "./file.ts"
import { registry, SETTING_KEYS, type SettingKey, type Settings } from "./registry.ts"
import type { Unit } from "./spec.ts"
import { SETTINGS_KEY } from "./storage.ts"

export type SettingsStore = {
  get(): Readonly<Settings>
  subscribe(fn: () => void): () => void
  set<K extends SettingKey>(key: K, value: Settings[K]): void
  setMany(values: Partial<Settings>): void
  reset(): void
}

type Options = { devmode: boolean; storage?: Storage; root?: HTMLElement }

const CSS_GROUPS = new Set(["Layout", "Look"])
const CSS_UNITS: Partial<Record<Unit, string>> = { px: "px", "%": "%", vw: "vw", ms: "ms" }

export function cssVariables(values: Readonly<Settings>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const key of SETTING_KEYS) {
    const e = registry[key]
    if (!CSS_GROUPS.has(e.group)) continue
    const name = `--${key.replaceAll(".", "-")}`
    if (e.kind === "number") out[name] = `${values[key]}${(e.unit && CSS_UNITS[e.unit]) ?? ""}`
    else if (e.kind === "color") out[name] = String(values[key])
  }
  return out
}

export function createSettingsStore({ devmode, storage = globalThis.localStorage, root }: Options): SettingsStore {
  let values: Readonly<Settings> = devmode ? { ...DEFAULTS, ...load(storage) } : DEFAULTS
  const listeners = new Set<() => void>()

  const commit = (next: Readonly<Settings>) => {
    values = next
    if (devmode) persist(storage, next)
    if (root) paint(root, next)
    for (const fn of listeners) fn()
  }

  if (root) paint(root, values)

  return {
    get: () => values,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    set(key, value) {
      commit({ ...values, [key]: value })
    },
    setMany(patch) {
      commit({ ...values, ...patch })
    },
    reset() {
      commit(DEFAULTS)
    },
  }
}

function load(storage: Storage | undefined): Partial<Settings> {
  try {
    const raw = storage?.getItem(SETTINGS_KEY)
    if (!raw) return {}
    const saved = (JSON.parse(raw) as { values?: Record<string, unknown> }).values ?? {}
    const out: Partial<Record<SettingKey, unknown>> = {}
    for (const [key, value] of Object.entries(saved)) {
      if (isSettingKey(key) && validateValue(key, value) === null) out[key] = value
    }
    return out as Partial<Settings>
  } catch {
    return {}
  }
}

function persist(storage: Storage | undefined, values: Readonly<Settings>) {
  const changed = changedKeys(values as Settings)
  try {
    if (!changed.length) storage?.removeItem(SETTINGS_KEY)
    else storage?.setItem(SETTINGS_KEY, JSON.stringify({ schema: 1, values: Object.fromEntries(changed.map((k) => [k, values[k]])) }))
  } catch {
    // Private browsing can refuse writes; the live values still apply.
  }
}

function paint(root: HTMLElement, values: Readonly<Settings>) {
  for (const [name, value] of Object.entries(cssVariables(values))) root.style.setProperty(name, value)
}

let shared: SettingsStore | undefined

export function settingsStore(): SettingsStore {
  shared ??= createSettingsStore({ devmode: devFlag(location.search), root: document.documentElement })
  return shared
}

export function useSettings(store: SettingsStore = settingsStore()): Readonly<Settings> {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

export function useSetting<K extends SettingKey>(key: K, store: SettingsStore = settingsStore()): Settings[K] {
  const read = () => store.get()[key]
  return useSyncExternalStore(store.subscribe, read, read)
}

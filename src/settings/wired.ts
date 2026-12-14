import { isSettingKey } from "./file.ts"
import type { SettingKey } from "./registry.ts"

// Every row is registered from pr-01; a row is live in the pane once some file in ./wired lists it.
// One file per feature, so PRs that run side by side add files instead of editing one list.
export function collectWired(modules: Record<string, unknown>): ReadonlySet<SettingKey> {
  const out = new Set<SettingKey>()
  for (const [file, mod] of Object.entries(modules)) {
    const wired = (mod as { wired?: unknown } | undefined)?.wired
    if (!Array.isArray(wired)) throw new Error(`${file} does not export wired`)
    for (const key of wired) {
      if (typeof key !== "string" || !isSettingKey(key)) throw new Error(`${file} wires ${JSON.stringify(key)}, which is not a setting`)
      out.add(key)
    }
  }
  return out
}

export const WIRED = collectWired(import.meta.glob("./wired/*.ts", { eager: true }))

// pnpm settings:import <file>: validates a settings file exported from the pane, rewrites src/settings/defaults.json,
// and prints every change for the PR body. Exits 1 and changes nothing when the file has any error.
import { readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { applySettingsFile, DEFAULTS, formatChange, parseSettingsText } from "../src/settings/file"

const input = process.argv[2]
if (!input) {
  console.error("usage: pnpm settings:import <settings file>")
  process.exit(2)
}

const parsed = parseSettingsText(await readFile(input, "utf8"))
if (!parsed.ok) {
  console.error(`${input}: ${parsed.errors.length} problem${parsed.errors.length === 1 ? "" : "s"}; nothing changed.`)
  for (const e of parsed.errors) console.error(`  ${e}`)
  process.exit(1)
}

const applied = applySettingsFile(DEFAULTS, { schema: 1, values: parsed.values })
if (!applied.ok) throw new Error(applied.errors.join("\n"))
if (!applied.changes.length) {
  console.log("src/settings/defaults.json already matches.")
} else {
  await writeFile(path.resolve(import.meta.dirname, "../src/settings/defaults.json"), applied.text)
  console.log(`src/settings/defaults.json: ${applied.changes.length} change${applied.changes.length === 1 ? "" : "s"}`)
  for (const c of applied.changes) console.log(`- ${formatChange(c)}`)
}

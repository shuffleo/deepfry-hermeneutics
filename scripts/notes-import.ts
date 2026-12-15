// pnpm notes:import <file>: lands findings and labels exported from a preview's draft (Copy or Download in the pane)
// in content/<view>/notes.json and stats.json, and prints every change for the PR body. Exits 1 and changes nothing
// when the file or the content it would make has any error.
import { readFile } from "node:fs/promises"
import { annotationsDir, formatLanded, landExport, LandError } from "./media/annotate"

const input = process.argv[2]
if (!input) {
  console.error("usage: pnpm notes:import <annotations file>")
  process.exit(2)
}

try {
  for (const line of formatLanded(await landExport(annotationsDir(), await readFile(input, "utf8")))) console.log(line)
} catch (err) {
  if (!(err instanceof LandError)) throw err
  console.error(`${input}: ${err.issues.length} problem${err.issues.length === 1 ? "" : "s"}; nothing changed.`)
  for (const issue of err.issues) console.error(`  ${issue}`)
  process.exit(1)
}

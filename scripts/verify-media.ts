// pnpm media:verify — every built view's tiers: 1 file per frame per tier at the exact size, no metadata,
// F_NatW × F_NatH matching the master, and each tier inside its budget.
import { readFile } from "node:fs/promises"
import path from "node:path"
import { parseManifest, parseRegistry } from "../src/model/schema"
import { readManifestJson } from "./media/build"
import { publishedFrames } from "./media/catalog"
import { loadContent, masterPaths } from "./media/content"
import { MEDIA_DIR } from "./media/paths"
import { budgetsFor, TIER_NAMES } from "./media/tiers"
import { mb, verifyStills } from "./media/verify"

const registry = parseRegistry(JSON.parse(await readFile(path.join(MEDIA_DIR, "registry.json"), "utf8")))
const issues: string[] = []
const MB = (bytes: number) => `${mb(bytes).toFixed(2)} MB`

for (const entry of registry.views) {
  const manifest = parseManifest(await readManifestJson(entry))
  const content = await loadContent(entry.V_Key)
  if (content.view.V_From) {
    console.log(`${entry.V_Key}: frames from ${content.view.V_From}`)
    continue
  }
  const useCatalog = process.env.HKM_MEDIA_CATALOG === "1"
  if (useCatalog) {
    const catalog = await publishedFrames(content)
    for (const [i, f] of manifest.frames.entries()) {
      const expected = catalog[i]!
      if (f.F_Hash !== expected.F_Hash || f.F_NatW !== expected.F_NatW || f.F_NatH !== expected.F_NatH ||
        TIER_NAMES.some(tier => f.F_Src[tier] !== expected.F_Src[tier])) {
        issues.push(`${entry.V_Key} R${i + 1}: built manifest differs from the published catalog`)
      }
    }
  }
  const budgets = budgetsFor(entry.V_Key, manifest.frames.length)
  const report = await verifyStills({
    view: manifest.view, frames: manifest.frames, mediaDir: MEDIA_DIR,
    masters: useCatalog ? undefined : masterPaths(content), budgets,
  })
  issues.push(...report.issues.map((i) => `${entry.V_Key} ${i}`))
  console.log(`${entry.V_Key}: ${manifest.frames.length} frames`)
  for (const tier of TIER_NAMES) {
    const count = new Set(manifest.frames.map((f) => f.F_Src[tier])).size
    if (count !== manifest.view.V_Rounds) issues.push(`${entry.V_Key} ${tier}: ${count} files for ${manifest.view.V_Rounds} frames`)
    const budget = tier === "zoom" ? `largest frame ${MB(report.maxZoom)} of ${budgets.zoomFrame} MB` : `budget ${budgets[tier].toFixed(2)} MB`
    console.log(`  ${tier.padEnd(5)} ${String(count).padStart(3)} files  ${MB(report.bytes[tier]).padStart(9)}  ${budget}`)
  }
}

if (issues.length) {
  console.error(`\n${issues.length} issue${issues.length === 1 ? "" : "s"}:\n${issues.map((i) => `  ${i}`).join("\n")}`)
  process.exit(1)
}
console.log("ok")

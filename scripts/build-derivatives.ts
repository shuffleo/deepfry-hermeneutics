// pnpm media:stills — every view's thumb, mid, full and zoom tiers, its manifest, and public/media/registry.json.
// Runs as part of prebuild. Unchanged masters come from node_modules/.cache/hk-media in a second or two.
import { rm } from "node:fs/promises"
import path from "node:path"
import { deriveViews, loadViews, seconds, writeManifests } from "./media/build"
import { listViewKeys } from "./media/content"
import { DEV_MEDIA_DIR, isProductionBuild, MEDIA_DIR } from "./media/paths"

const started = performance.now()
const production = isProductionBuild()
const views = await loadViews(production)
if (production) {
  // A production build ships no test view and no /dev/ page media, even from an earlier build in this checkout.
  const kept = new Set<string>(views.map((v) => v.view.V_Key))
  for (const key of await listViewKeys()) if (!kept.has(key)) await rm(path.join(MEDIA_DIR, key), { recursive: true, force: true })
  await rm(DEV_MEDIA_DIR, { recursive: true, force: true })
}
const frames = await deriveViews(views, process.env.HKM_MEDIA_CATALOG === "1")
const listed = await writeManifests(views, frames, production)
console.log(`media:stills ${production ? "(production) " : ""}${listed.map((v) => v.V_Key).join(", ")} in ${seconds(started)}`)

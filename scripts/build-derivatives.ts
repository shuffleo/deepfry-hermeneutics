// pnpm media:stills — every view's thumb, mid, full and zoom tiers, its manifest, and public/media/registry.json.
// Runs as part of prebuild. Unchanged masters come from node_modules/.cache/hk-media in a second or two.
import { deriveViews, loadViews, seconds, writeManifests } from "./media/build"
import { isProductionBuild } from "./media/paths"

const started = performance.now()
const production = isProductionBuild()
const views = await loadViews(production)
const frames = await deriveViews(views)
const listed = await writeManifests(views, frames, production)
console.log(`media:stills ${production ? "(production) " : ""}${listed.map((v) => `${v.V_Key} ${v.V_Mode}`).join(", ")} in ${seconds(started)}`)

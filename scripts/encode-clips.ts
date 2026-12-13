// pnpm media:clips — a view's delivery clips into public/media/<key>/clips/, its content/<key>/clips.json, and
// fresh manifests. Synthetic views take the masters make-synthetic-clips listed; other views name a list.
//   --view test.synthetic   --gop clip|12|6|1   --reverse | --no-reverse   --layout clips|stitched|chunks
//   --masters <file.json>
import { readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { deriveViews, flag, loadViews, prune, seconds, writeManifests, arg } from "./media/build"
import { clipsPath, isTestView, loadContent, loadContentRegistry } from "./media/content"
import { encodeClips, parseGop, parseLayout } from "./media/encode"
import { CACHE_DIR, isProductionBuild, MEDIA_DIR } from "./media/paths"
import { splitSrc } from "./media/verify"

const started = performance.now()
const key = arg("view") ?? "test.synthetic"
const content = await loadContent(key)
const test = isTestView(content, await loadContentRegistry())
const production = isProductionBuild()
if (test && production) {
  console.log(`media:clips skipped: production builds leave out test views`)
  process.exit(0)
}

const gop = parseGop(arg("gop") ?? "12")
const layout = parseLayout(arg("layout") ?? "clips")
const reverse = !flag("no-reverse")
const list = arg("masters") ?? path.join(CACHE_DIR, "synthetic", `${key}.masters.json`)
const masters = JSON.parse(await readFile(list, "utf8")) as string[]
if (masters.length !== content.view.V_Rounds - 1) throw new Error(`${list} lists ${masters.length} masters for ${content.view.V_Rounds - 1} transitions`)

const prefix = `${key}/clips`
const record = await encodeClips({
  view: content.view,
  masters,
  mediaDir: MEDIA_DIR,
  prefix,
  gop,
  reverse,
  layout,
  cacheDir: CACHE_DIR,
  prompts: test ? undefined : content.frames.slice(1).map((f) => f.F_Prompt),
})
await prune(path.join(MEDIA_DIR, prefix), new Set(record.clips.flatMap((c) => Object.values(c.C_Src).map((s) => path.basename(splitSrc(s).file)))))
await writeFile(clipsPath(key), `${JSON.stringify(record, null, 2)}\n`)

const views = await loadViews(production)
await writeManifests(views, await deriveViews(views), production)
console.log(`media:clips ${key}: ${record.clips.length} clips, layout ${layout}, gop ${gop}${reverse ? ", reversed copies" : ""}, ${seconds(started)}`)

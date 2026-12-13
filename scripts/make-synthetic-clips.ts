// pnpm media:synthetic runs this, then encode-clips. One synthetic master per transition of a test view, from
// its stills, timed by its V_TMs and V_TMsAt. Masters are cached by their stills' hashes and settings.
//   --view test.synthetic   --size 1080x1446   --fps 24   --ms 3000 (every clip)   --grain 4
import { mkdir, rename, writeFile } from "node:fs/promises"
import path from "node:path"
import { isTestView, loadContent, loadContentRegistry, masterPaths } from "./media/content"
import { cached } from "./media/derive"
import { cacheKey, sha256File } from "./media/hash"
import { transitionMs } from "./media/manifest"
import { arg, seconds } from "./media/build"
import { CACHE_DIR, isProductionBuild } from "./media/paths"
import { ENCODE_POOL, pool } from "./media/pool"
import { makeSyntheticClip, SYNTHETIC, syntheticArgs } from "./media/synthetic"

const started = performance.now()
const key = arg("view") ?? "test.synthetic"
const content = await loadContent(key)
if (!isTestView(content, await loadContentRegistry())) throw new Error(`${key} is not a test view; synthetic clips are for test views only`)
if (isProductionBuild()) {
  console.log(`media:synthetic skipped: production builds leave out test views`)
  process.exit(0)
}

const [w, h] = (arg("size") ?? `${SYNTHETIC.w}x${SYNTHETIC.h}`).split("x").map(Number) as [number, number]
const fps = Number(arg("fps") ?? SYNTHETIC.fps)
const grain = Number(arg("grain") ?? SYNTHETIC.grain)
const fixedMs = arg("ms") ? Number(arg("ms")) : undefined
if (!(w > 0 && h > 0 && fps > 0 && grain >= 0)) throw new Error("--size takes WxH, --fps and --grain positive numbers")

const stills = masterPaths(content)
const hashes = await Promise.all(stills.map(sha256File))
const transitions = Array.from({ length: content.view.V_Rounds - 1 }, (_, i) => i + 1)
let made = 0
const masters = await pool(transitions, ENCODE_POOL, async (from) => {
  const ms = fixedMs ?? transitionMs(content.view, from)
  const recipe = { clip: from, size: { w, h }, fps, ms, grain }
  const out = path.join(CACHE_DIR, "synthetic", `${cacheKey("synthetic", hashes[from - 1], hashes[from], syntheticArgs(recipe))}.mp4`)
  if (!(await cached(out))) {
    const tmp = `${out}.${process.pid}.tmp.mp4`
    await makeSyntheticClip({ ...recipe, from: stills[from - 1]!, to: stills[from]!, out: tmp })
    await rename(tmp, out)
    made++
  }
  return out
})

// encode-clips reads the masters from this list, in transition order.
const list = path.join(CACHE_DIR, "synthetic", `${key}.masters.json`)
await mkdir(path.dirname(list), { recursive: true })
await writeFile(list, JSON.stringify(masters, null, 2))
console.log(`media:synthetic ${key}: ${masters.length} masters at ${w} × ${h}, ${fps} fps, grain ${grain}; ${made} made, ${masters.length - made} cached, ${seconds(started)}`)

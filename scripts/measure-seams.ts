// pnpm media:seams — out/seams.csv: three SSIM scores at every frame of every video view: the arriving clip's
// end against the still, the still against the leaving clip's start, and the one clip's end against the next
// one's start. Fails when a score falls below --min (0.99), as it would for a clip off its stills.
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { parseRegistry } from "../src/model/schema"
import { arg } from "./media/build"
import { loadClips, loadContent, masterPaths } from "./media/content"
import { MEDIA_DIR, OUT_DIR } from "./media/paths"
import { measureSeams, seamsCsv } from "./media/seams"

const min = Number(arg("min") ?? 0.99)
const only = arg("view")
const registry = parseRegistry(JSON.parse(await readFile(path.join(MEDIA_DIR, "registry.json"), "utf8")))
const views = registry.views.filter((v) => v.V_Mode === "video" && (!only || v.V_Key === only))
if (!views.length) throw new Error(only ? `${only} is not a video view in public/media/registry.json` : "no video views in public/media/registry.json")

const lines: string[] = []
const low: string[] = []
for (const entry of views) {
  const content = await loadContent(entry.V_Key)
  const record = await loadClips(entry.V_Key)
  if (!record) throw new Error(`${entry.V_Key}: no content/${entry.V_Key}/clips.json; run its encode-clips first`)
  const rows = await measureSeams({ view: content.view, record, mediaDir: MEDIA_DIR, stills: masterPaths(content) })
  const csv = seamsCsv(rows).trimEnd().split("\n")
  if (!lines.length) lines.push(`view,${csv[0]}`)
  lines.push(...csv.slice(1).map((l) => `${entry.V_Key},${l}`))
  const scores = rows.flatMap((r) => (["endVsStill", "stillVsNext", "endVsNext"] as const).flatMap((k) => (r[k] === undefined ? [] : [{ at: r.at, k, s: r[k] }])))
  const worst = scores.reduce((a, b) => (b.s < a.s ? b : a))
  console.log(`${entry.V_Key}: ${scores.length} scores at ${rows.length} frames, lowest ${worst.s.toFixed(4)} (${worst.at} ${worst.k}), mean ${(scores.reduce((a, b) => a + b.s, 0) / scores.length).toFixed(4)}`)
  low.push(...scores.filter((x) => x.s < min).map((x) => `${entry.V_Key} ${x.at} ${x.k} ${x.s.toFixed(4)}`))
}
await mkdir(OUT_DIR, { recursive: true })
await writeFile(path.join(OUT_DIR, "seams.csv"), `${lines.join("\n")}\n`)
console.log(`wrote out/seams.csv`)
if (low.length) {
  console.error(`${low.length} score${low.length === 1 ? "" : "s"} below ${min}:\n${low.map((l) => `  ${l}`).join("\n")}`)
  process.exit(1)
}

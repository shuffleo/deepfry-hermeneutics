// pnpm media:verify — every built view's tiers: 1 file per frame per tier at the exact size, no metadata,
// F_NatW × F_NatH matching the master, and each tier inside its budget.
// pnpm media:verify-clips (--clips) — every video view's clips: one per transition, one shared size, frame
// counts matching T_Ms, H.264 High with faststart, and first and last frames matching their stills.
import { readFile } from "node:fs/promises"
import path from "node:path"
import { parseManifest, parseRegistry } from "../src/model/schema"
import { flag, readManifestJson } from "./media/build"
import { loadClips, loadContent, masterPaths } from "./media/content"
import { probeMp4 } from "./media/mp4"
import { MEDIA_DIR } from "./media/paths"
import { BUDGETS, TIER_NAMES } from "./media/tiers"
import { mb, splitSrc, verifyClips, verifyStills } from "./media/verify"

const registry = parseRegistry(JSON.parse(await readFile(path.join(MEDIA_DIR, "registry.json"), "utf8")))
const issues: string[] = []
const MB = (bytes: number) => `${mb(bytes).toFixed(2)} MB`

if (flag("clips")) {
  const video = registry.views.filter((v) => v.V_Mode === "video")
  if (!video.length) issues.push("no video views in public/media/registry.json; run pnpm media:synthetic")
  for (const entry of video) {
    const content = await loadContent(entry.V_Key)
    const record = await loadClips(entry.V_Key)
    if (!record) {
      issues.push(`${entry.V_Key}: no content/${entry.V_Key}/clips.json`)
      continue
    }
    const found = await verifyClips({ view: content.view, record, mediaDir: MEDIA_DIR, stills: masterPaths(content) })
    issues.push(...found.map((i) => `${entry.V_Key} ${i}`))

    const files = [...new Set(record.clips.flatMap((c) => Object.entries(c.C_Src).map(([dir, s]) => `${dir} ${splitSrc(s).file}`)))]
    const totals = { fwd: { bytes: 0, ms: 0, gops: [] as number[] }, rev: { bytes: 0, ms: 0, gops: [] as number[] } }
    for (const f of files) {
      const [dir, file] = f.split(" ") as ["fwd" | "rev", string]
      const info = probeMp4(await readFile(path.join(MEDIA_DIR, file)))
      const t = totals[dir]
      t.bytes += info.sampleBytes.reduce((a, b) => a + b, 0)
      t.ms += info.durationMs
      info.keyframeAt.forEach((k, i) => t.gops.push(info.sampleBytes.slice(k, info.keyframeAt[i + 1] ?? info.frames).reduce((a, b) => a + b, 0)))
    }
    const first = record.clips[0]
    console.log(`${entry.V_Key}: ${record.clips.length} clips at ${first?.C_W} × ${first?.C_H}, ${first?.C_Fps} fps, layout ${record.layout}, gop ${record.gop}`)
    for (const [dir, t] of Object.entries(totals)) {
      if (!t.gops.length) continue
      const mean = t.gops.reduce((a, b) => a + b, 0) / t.gops.length
      console.log(
        `  ${dir}: ${MB(t.bytes)}, ${((t.bytes * 8) / (t.ms / 1000) / 1e6).toFixed(1)} Mbps; per keyframe interval mean ${MB(mean)}, max ${MB(Math.max(...t.gops))}`,
      )
    }
  }
} else {
  for (const entry of registry.views) {
    const manifest = parseManifest(await readManifestJson(entry))
    const content = await loadContent(entry.V_Key)
    if (content.view.V_From) {
      console.log(`${entry.V_Key}: frames from ${content.view.V_From}`)
      continue
    }
    const report = await verifyStills({ view: manifest.view, frames: manifest.frames, mediaDir: MEDIA_DIR, masters: masterPaths(content) })
    issues.push(...report.issues.map((i) => `${entry.V_Key} ${i}`))
    console.log(`${entry.V_Key}: ${manifest.frames.length} frames`)
    for (const tier of TIER_NAMES) {
      const count = new Set(manifest.frames.map((f) => f.F_Src[tier])).size
      if (count !== manifest.view.V_Rounds) issues.push(`${entry.V_Key} ${tier}: ${count} files for ${manifest.view.V_Rounds} frames`)
      const budget = tier === "zoom" ? `largest frame ${MB(report.maxZoom)} of ${BUDGETS.zoomFrame} MB` : `budget ${BUDGETS[tier]} MB`
      console.log(`  ${tier.padEnd(5)} ${String(count).padStart(3)} files  ${MB(report.bytes[tier]).padStart(9)}  ${budget}`)
    }
  }
}

if (issues.length) {
  console.error(`\n${issues.length} issue${issues.length === 1 ? "" : "s"}:\n${issues.map((i) => `  ${i}`).join("\n")}`)
  process.exit(1)
}
console.log("ok")

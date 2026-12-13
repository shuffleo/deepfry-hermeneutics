import { readFile, stat } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { formatAnchor } from "../../src/model/anchor.ts"
import type { ContentView } from "../../src/model/schema"
import type { FrameSrc } from "../../src/model/types"
import { round } from "../../src/model/types"
import { exists } from "./derive"
import { readFrames } from "./ffmpeg"
import { analysisGray, dhashDistance, stillRgb } from "./image"
import { transitionMs, type ClipRow, type ClipsRecord } from "./manifest"
import { probeMp4, type Mp4Info } from "./mp4"
import { BUDGETS, TIER_NAMES, tierSize, type Budgets, type TierName } from "./tiers"

// Megabytes as Pages and the budgets count them: 10^6 bytes.
export const mb = (bytes: number) => bytes / 1e6
const R = (n: number) => formatAnchor({ round: round(n), pos: 0 })

type StillsOptions = {
  view: { V_AspectW: number; V_AspectH: number }
  frames: Array<{ F_Round: number; F_NatW: number; F_NatH: number; F_Src: FrameSrc }>
  mediaDir: string
  // The master for each frame, in the same order.
  masters: string[]
  budgets?: Budgets
}

export type StillsReport = { issues: string[]; bytes: Record<TierName, number>; maxZoom: number }

export async function verifyStills(opts: StillsOptions): Promise<StillsReport> {
  const budgets = opts.budgets ?? BUDGETS
  const issues: string[] = []
  const bytes: Record<TierName, number> = { thumb: 0, mid: 0, full: 0, zoom: 0 }
  let maxZoom = 0
  await Promise.all(
    opts.frames.map(async (f, i) => {
      const at = R(f.F_Round)
      const master = await sharp(opts.masters[i]!).metadata()
      if (master.width !== f.F_NatW || master.height !== f.F_NatH) {
        issues.push(`${at}: F_NatW × F_NatH ${f.F_NatW} × ${f.F_NatH} is not the master's ${master.width} × ${master.height}`)
      }
      for (const tier of TIER_NAMES) {
        const file = path.join(opts.mediaDir, f.F_Src[tier])
        if (!(await exists(file))) {
          issues.push(`${at} ${tier}: ${f.F_Src[tier]} is missing`)
          continue
        }
        const size = (await stat(file)).size
        bytes[tier] += size
        if (tier === "zoom") {
          maxZoom = Math.max(maxZoom, size)
          if (mb(size) > budgets.zoomFrame) issues.push(`${at} zoom is ${mb(size).toFixed(2)} MB, above ${budgets.zoomFrame} MB`)
        }
        const m = await sharp(file).metadata()
        const want = tierSize(tier, opts.view, { w: f.F_NatW, h: f.F_NatH })
        if (m.format !== "webp") issues.push(`${at} ${tier}: ${m.format}, not webp`)
        if (m.width !== want.w || m.height !== want.h) issues.push(`${at} ${tier}: ${m.width} × ${m.height}, expected ${want.w} × ${want.h}`)
        if (m.exif || m.icc || m.xmp) issues.push(`${at} ${tier}: carries metadata`)
      }
    }),
  )
  for (const tier of ["thumb", "mid", "full"] as const) {
    if (mb(bytes[tier]) > budgets[tier]) issues.push(`${tier} totals ${mb(bytes[tier]).toFixed(2)} MB, above ${budgets[tier]} MB`)
  }
  return { issues: issues.sort(), bytes, maxZoom }
}

// A clip's src is a file, or a span of a stitched or chunked file: "stitched.ab12cd34.mp4#t=3,6".
export function splitSrc(src: string): { file: string; start: number } {
  const [file, frag] = src.split("#t=") as [string, string | undefined]
  return { file, start: frag ? Number(frag.split(",")[0]) : 0 }
}

export type ClipFrames = { first: Uint8Array; last: Uint8Array }

// The first and last frames of a clip's forward or reversed copy, as RGB at the clip's size.
export async function clipEnds(mediaDir: string, clip: ClipRow, dir: "fwd" | "rev"): Promise<ClipFrames> {
  const { file, start } = splitSrc(clip.C_Src[dir]!)
  const at = Math.round(start * clip.C_Fps)
  const frames = await readFrames(path.join(mediaDir, file), [at, at + clip.C_Frames - 1], { w: clip.C_W, h: clip.C_H })
  return { first: frames.get(at)!, last: frames.get(at + clip.C_Frames - 1)! }
}

// dHash distance at or under this counts as the same picture through grain and the codec.
export const DHASH_MAX = 6

type ClipsOptions = { view: ContentView; record: ClipsRecord; mediaDir: string; stills: string[] }

export async function verifyClips(opts: ClipsOptions): Promise<string[]> {
  const { view, record, mediaDir } = opts
  const issues: string[] = []
  const need = view.V_Rounds - 1
  if (record.clips.length !== need) issues.push(`${record.clips.length} clip${record.clips.length === 1 ? "" : "s"} for ${need} transitions`)
  const probes = new Map<string, Promise<Mp4Info | null>>()
  const probe = (file: string) => {
    if (!probes.has(file)) {
      const full = path.join(mediaDir, file)
      probes.set(file, exists(full).then(async (ok) => (ok ? probeMp4(await readFile(full)) : null)))
    }
    return probes.get(file)!
  }
  const first = record.clips[0]
  const stillGray = new Map<string, ReturnType<typeof analysisGray>>()
  const still = async (round: number, w: number, h: number) => {
    const key = `${round}:${w}x${h}`
    if (!stillGray.has(key)) stillGray.set(key, analysisGray(await stillRgb(opts.stills[round - 1]!, w, h), w, h))
    return stillGray.get(key)!
  }

  for (const [i, clip] of record.clips.entries()) {
    const label = `${R(clip.T_From)}→${R(clip.T_From + 1)}`
    if (clip.T_From !== i + 1) issues.push(`clips.${i}: T_From ${clip.T_From}, expected ${i + 1}`)
    if (first && (clip.C_W !== first.C_W || clip.C_H !== first.C_H)) {
      issues.push(`${label} is ${clip.C_W} × ${clip.C_H}, not the first clip's ${first.C_W} × ${first.C_H}`)
    }
    const tms = transitionMs(view, clip.T_From)
    const want = Math.round((tms * clip.C_Fps) / 1000)
    if (clip.C_Frames !== want) {
      const has = Math.round((clip.C_Frames / clip.C_Fps) * 1000)
      issues.push(`${label} has ${clip.C_Frames} frames (${has} ms), not the ${want} frames of T_Ms ${tms} ms`)
    }
    const dirs = (["fwd", "rev"] as const).filter((d) => clip.C_Src[d])
    if (record.reverse && !clip.C_Src.rev) issues.push(`${label}: no reversed copy`)
    let readable = true
    for (const dir of dirs) {
      const { file } = splitSrc(clip.C_Src[dir]!)
      const info = await probe(file)
      if (!info) {
        issues.push(`${label}: ${file} is missing`)
        readable = false
        continue
      }
      const problems = [
        info.codec !== "avc1" && `codec ${info.codec}`,
        info.profile !== "High" && `profile ${info.profile}`,
        !info.faststart && "no faststart",
        (info.width !== clip.C_W || info.height !== clip.C_H) && `${info.width} × ${info.height} in the file`,
        Math.abs(info.fps - clip.C_Fps) > 0.01 && `${info.fps} fps in the file`,
        record.layout === "clips" && info.frames !== clip.C_Frames && `${info.frames} frames in the file`,
      ].filter(Boolean)
      if (problems.length) {
        issues.push(`${label} ${dir}: ${problems.join(", ")}`)
        readable = false
      }
    }
    if (!readable || clip.T_From + 1 > opts.stills.length) continue
    for (const dir of dirs) {
      const ends = await clipEnds(mediaDir, clip, dir)
      const [startRound, endRound] = dir === "fwd" ? [clip.T_From, clip.T_From + 1] : [clip.T_From + 1, clip.T_From]
      const name = dir === "fwd" ? label : `${label} reversed`
      const d0 = dhashDistance(analysisGray(ends.first, clip.C_W, clip.C_H), await still(startRound, clip.C_W, clip.C_H))
      const d1 = dhashDistance(analysisGray(ends.last, clip.C_W, clip.C_H), await still(endRound, clip.C_W, clip.C_H))
      if (d0 > DHASH_MAX) issues.push(`${name} first frame does not match still ${R(startRound)} (dHash distance ${d0})`)
      if (d1 > DHASH_MAX) issues.push(`${name} last frame does not match still ${R(endRound)} (dHash distance ${d1})`)
    }
  }
  return issues
}

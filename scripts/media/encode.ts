import { copyFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import type { ContentView } from "../../src/model/schema"
import { unreachable } from "../../src/model/unreachable.ts"
import { cached, exists } from "./derive"
import { ffmpeg } from "./ffmpeg"
import { cacheKey, hash8, sha256 } from "./hash"
import type { ClipRow, ClipsRecord, Gop, Layout } from "./manifest"
import { probeMp4 } from "./mp4"
import { pairName } from "./paths"
import { ENCODE_POOL, pool, POOL } from "./pool"

type Size = { w: number; h: number }
type Ratio = Pick<ContentView, "V_AspectW" | "V_AspectH">

// Cloudflare Pages refuses files of 25 MiB or more.
export const CHUNK_LIMIT = 25 * 1024 * 1024

// H.264 High, yuv420p, faststart, no audio. x264's default crf 23 puts the synthetic clips at 10 to 14 Mbps,
// above the plan's 8 Mbps for a Kling morph; crf 18 put them at 27 Mbps.
const DELIVERY = ["-c:v", "libx264", "-preset", "medium", "-crf", "23", "-profile:v", "high", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart"]

// A clip within 1 px of the view's ratio keeps its size; otherwise the long side is centre-cropped to fit,
// rounded to an even number for yuv420p.
export function deliverySize(src: Size, view: Ratio): Size {
  const ideal = (src.w * view.V_AspectH) / view.V_AspectW
  if (Math.abs(src.h - ideal) <= 1) return src
  if (src.h < ideal) return { w: even((src.h * view.V_AspectW) / view.V_AspectH), h: src.h }
  return { w: src.w, h: even(ideal) }
}

function even(n: number): number {
  return Math.round(n / 2) * 2
}

export function parseGop(text: string): Gop {
  if (text === "clip") return "clip"
  const n = Number(text)
  if (!Number.isInteger(n) || n < 1) throw new Error(`--gop takes "clip" or a whole number of frames from 1, not ${JSON.stringify(text)}`)
  return n
}

export function parseLayout(text: string): Layout {
  if (text === "clips" || text === "stitched" || text === "chunks") return text
  throw new Error(`--layout takes clips, stitched or chunks, not ${JSON.stringify(text)}`)
}

// Consecutive clips grouped in order, each group's total under CHUNK_LIMIT.
export function planChunks(bytes: number[]): number[][] {
  const chunks: number[][] = []
  let total = 0
  bytes.forEach((b, i) => {
    if (b >= CHUNK_LIMIT) throw new Error(`clip ${i + 1} is ${mib(b)} MiB alone, above the ${mib(CHUNK_LIMIT)} MiB file limit`)
    const last = chunks.at(-1)
    if (last && total + b < CHUNK_LIMIT) {
      last.push(i)
      total += b
    } else {
      chunks.push([i])
      total = b
    }
  })
  return chunks
}

const mib = (b: number) => (b / 1024 / 1024).toFixed(1)

type Options = {
  view: Ratio
  // One master per transition, in order from T_From 1.
  masters: string[]
  mediaDir: string
  prefix: string
  gop: Gop
  reverse: boolean
  layout: Layout
  cacheDir: string
  prompts?: Array<string | undefined>
}

type Source = { file: string; hash: string; size: Size; crop: Size; fps: number; frames: number }

export async function encodeClips(opts: Options): Promise<ClipsRecord> {
  const sources = await pool(opts.masters, POOL, async (file): Promise<Source> => {
      const bytes = await readFile(file)
      const info = probeMp4(bytes)
      const size = { w: info.width, h: info.height }
      return { file, hash: sha256(bytes), size, crop: deliverySize(size, opts.view), fps: info.fps, frames: info.frames }
  })
  const outDir = path.join(opts.mediaDir, opts.prefix)
  await mkdir(outDir, { recursive: true })
  const publish = async (cached: string, stem: string) => {
    const name = `${stem}.${hash8(await readFile(cached))}.mp4`
    const file = path.join(outDir, name)
    if (!(await exists(file))) await copyFile(cached, file)
    return `${opts.prefix}/${name}`
  }
  const row = (s: Source, i: number, src: ClipRow["C_Src"]): ClipRow => ({
    T_From: i + 1,
    C_W: s.crop.w,
    C_H: s.crop.h,
    C_Fps: s.fps,
    C_Frames: s.frames,
    C_Hash: s.hash,
    C_Src: src,
    ...(opts.prompts?.[i] ? { C_Prompt: opts.prompts[i] } : {}),
  })
  const record = { layout: opts.layout, gop: opts.gop, reverse: opts.reverse }

  const single = await pool(sources, ENCODE_POOL, async (s) => ({
    fwd: await encodeOne(s, false, opts),
    rev: opts.reverse ? await encodeOne(s, true, opts) : undefined,
  }))
  switch (opts.layout) {
    case "clips": {
      const clips = await Promise.all(
        sources.map(async (s, i) => {
          const stem = pairName(i + 1)
          const fwd = await publish(single[i]!.fwd, stem)
          const rev = single[i]!.rev ? await publish(single[i]!.rev!, `${stem}.rev`) : undefined
          return row(s, i, rev ? { fwd, rev } : { fwd })
        }),
      )
      return { ...record, clips }
    }
    case "stitched":
    case "chunks": {
      const groups = opts.layout === "stitched" ? [sources.map((_, i) => i)] : planChunks(await Promise.all(single.map(async (s) => (await readFile(s.fwd)).byteLength)))
      const clips: ClipRow[] = []
      for (const [g, group] of groups.entries()) {
        const members = group.map((i) => sources[i]!)
        const odd = members.find((s) => s.crop.w !== members[0]!.crop.w || s.crop.h !== members[0]!.crop.h || s.fps !== members[0]!.fps)
        if (odd) throw new Error(`${odd.file} is ${odd.crop.w} × ${odd.crop.h} at ${odd.fps} fps; one file needs one size and rate`)
        const stem = opts.layout === "stitched" ? "stitched" : `chunk-${String(g + 1).padStart(2, "0")}`
        const fwd = await publish(await concat(group.map((i) => single[i]!.fwd), opts.cacheDir), stem)
        const rev = opts.reverse ? await publish(await concat(group.toReversed().map((i) => single[i]!.rev!), opts.cacheDir), `${stem}.rev`) : undefined
        const total = members.reduce((n, s) => n + s.frames, 0)
        let at = 0
        for (const i of group) {
          const s = sources[i]!
          const span = (a: number, b: number) => `#t=${seconds(a / s.fps)},${seconds(b / s.fps)}`
          const src: ClipRow["C_Src"] = { fwd: `${fwd}${span(at, at + s.frames)}` }
          if (rev) src.rev = `${rev}${span(total - at - s.frames, total - at)}`
          clips.push(row(s, i, src))
          at += s.frames
        }
      }
      return { ...record, clips }
    }
    default:
      return unreachable(opts.layout)
  }
}

function seconds(s: number): string {
  return String(Math.round(s * 1000) / 1000)
}

// One clip's delivery file, from the cache when its master and settings are unchanged.
async function encodeOne(s: Source, reverse: boolean, opts: Pick<Options, "gop" | "cacheDir">): Promise<string> {
  const key = cacheKey("deliver", s.hash, s.crop, reverse, opts.gop, DELIVERY)
  const out = path.join(opts.cacheDir, "deliver", `${key}.mp4`)
  if (await cached(out)) return out
  await mkdir(path.dirname(out), { recursive: true })
  const gop = opts.gop === "clip" ? s.frames : opts.gop
  const crop = `crop=${s.crop.w}:${s.crop.h}:${(s.size.w - s.crop.w) / 2}:${(s.size.h - s.crop.h) / 2},setsar=1`
  const tmp = `${out}.${process.pid}.tmp.mp4`
  await ffmpeg([
    ...["-i", s.file, "-vf", reverse ? `${crop},reverse` : crop],
    ...DELIVERY,
    ...["-g", String(gop), "-keyint_min", String(gop), "-sc_threshold", "0"],
    tmp,
  ])
  await rename(tmp, out)
  return out
}

// Clip files joined end to end without re-encoding, so each clip keeps the keyframe it starts on and a
// `#t=` seek lands on one.
async function concat(files: string[], cacheDir: string): Promise<string> {
  const key = cacheKey("concat", await Promise.all(files.map(async (f) => sha256(await readFile(f)))))
  const out = path.join(cacheDir, "concat", `${key}.mp4`)
  if (await cached(out)) return out
  await mkdir(path.dirname(out), { recursive: true })
  const list = `${out}.${process.pid}.txt`
  await writeFile(list, files.map((f) => `file '${f.replaceAll("'", "'\\''")}'`).join("\n"))
  const tmp = `${out}.${process.pid}.tmp.mp4`
  await ffmpeg(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", tmp])
  await rename(tmp, out)
  await rm(list)
  return out
}

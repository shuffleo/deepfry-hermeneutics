import { copyFile, mkdir, readFile, rename, stat, utimes, writeFile } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import type { FrameSrc } from "../../src/model/types"
import { cacheKey, hash8, sha256File } from "./hash"
import { pad } from "./paths"
import { TIER_NAMES, TIERS, tierSize, WEBP, type TierName, type Tiers } from "./tiers"

export type DerivedFrame = { F_Round: number; F_NatW: number; F_NatH: number; F_Hash: string; F_Src: FrameSrc }

type Options = {
  view: { V_AspectW: number; V_AspectH: number }
  master: string
  round: number
  // Files go to <mediaDir>/<prefix>/, and F_Src paths are relative to mediaDir, as the manifest serves them.
  mediaDir: string
  prefix: string
  cacheDir: string
  tiers?: Tiers
}

// One master to its four tiers. sharp strips EXIF, ICC and XMP unless asked to keep them, and converts the
// master's colour profile to sRGB first. A tier whose master, size and settings are unchanged comes from the cache.
export async function deriveFrame(opts: Options): Promise<DerivedFrame> {
  const tiers = opts.tiers ?? TIERS
  const F_Hash = await sha256File(opts.master)
  const meta = await sharp(opts.master).metadata()
  const native = { w: meta.width, h: meta.height }
  const outDir = path.join(opts.mediaDir, opts.prefix)
  await mkdir(outDir, { recursive: true })
  const entries = await Promise.all(
    TIER_NAMES.map(async (tier): Promise<[TierName, string]> => {
      const bytes = await tierBytes(opts.master, F_Hash, tier, tierSize(tier, opts.view, native, tiers), tiers, opts.cacheDir)
      const name = `${pad(opts.round)}.${tier}.${hash8(bytes.data)}.webp`
      const file = path.join(outDir, name)
      if (!(await exists(file))) await copyFile(bytes.file, file)
      return [tier, `${opts.prefix}/${name}`]
    }),
  )
  return { F_Round: opts.round, F_NatW: native.w, F_NatH: native.h, F_Hash, F_Src: Object.fromEntries(entries) as Record<TierName, string> satisfies FrameSrc }
}

async function tierBytes(master: string, masterHash: string, tier: TierName, size: { w: number; h: number }, tiers: Tiers, cacheDir: string) {
  const { quality, short } = tiers[tier]
  const key = cacheKey("tier", masterHash, size, quality, WEBP, sharp.versions)
  const file = path.join(cacheDir, "tiers", `${key}.webp`)
  if (await cached(file)) return { file, data: new Uint8Array(await readFile(file)) }
  let img = sharp(master)
  // Lanczos3 for the 896 × 1200 masters that tiers upscale; zoom stays at native size, never resampled.
  if (short !== "native") img = img.resize(size.w, size.h, { fit: "fill", kernel: "lanczos3" })
  const data = await img.webp({ quality, ...WEBP }).toBuffer()
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  await writeFile(tmp, data)
  await rename(tmp, file)
  return { file, data: new Uint8Array(data) }
}

// A cache hit, marked as used: CI drops cache files a build did not touch, so the cache does not grow forever.
export async function cached(file: string): Promise<boolean> {
  const now = new Date()
  return utimes(file, now, now).then(
    () => true,
    () => false,
  )
}

export async function exists(file: string): Promise<boolean> {
  return stat(file).then(
    () => true,
    () => false,
  )
}

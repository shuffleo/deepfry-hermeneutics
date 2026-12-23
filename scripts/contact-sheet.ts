// pnpm media:contact-sheet — the crops /dev/contact-sheet/ shows Leo to pick the `full` and `zoom` qualities:
// for four sample frames, 1:1 crops of the master beside `full` and `zoom` encoded at q85, q90 and q95 and at
// the shipped quality. Each crop is cut from the decoded encode and saved losslessly, so it shows exactly what
// that quality keeps of the dither and neon grain. Runs in prebuild; skipped on production builds.
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import sharp, { type OutputInfo } from "sharp"
import { seconds } from "./media/build"
import { loadContent, masterPaths } from "./media/content"
import { cached, exists } from "./media/derive"
import { cacheKey, sha256File } from "./media/hash"
import { CACHE_DIR, DEV_MEDIA_DIR, isProductionBuild, pad } from "./media/paths"
import { pool, POOL } from "./media/pool"
import { BUDGETS, TIERS, tierSize, WEBP } from "./media/tiers"

if (isProductionBuild()) {
  console.log("media:contact-sheet skipped: production builds leave out the /dev/ pages")
  process.exit(0)
}

const started = performance.now()
const VIEW = "hk.nano-banana-pro"
// One of the 896 × 1200 frames that `full` upscales, and three 1792 × 2400 frames from early, middle and late.
const ROUNDS = [1, 13, 33, 46]
// Crop centres as shares of the frame, and the crop's side in image pixels.
const REGIONS = [
  { id: "upper", x: 0.5, y: 0.3 },
  { id: "lower", x: 0.3, y: 0.72 },
]
const CROP = 360
const QUALITIES = [85, 90, 95]

type Item = { label: string; tier: "master" | "full" | "zoom"; quality: number | null; shipped: boolean; bytes: number | null; src: string }
type Sheet = {
  key: string
  view: string
  crop: number
  shipped: { full: number; zoom: number }
  budgets: typeof BUDGETS
  rounds: Array<{ round: number; natW: number; natH: number; regions: Array<{ id: string; items: Item[] }> }>
}

const content = await loadContent(VIEW)
const masters = ROUNDS.map((r) => masterPaths(content)[r - 1]!)
if (process.env.HKM_MEDIA_CATALOG === "1" && !(await Promise.all(masters.map(exists))).every(Boolean)) {
  await rm(path.join(DEV_MEDIA_DIR, "contact-sheet"), { recursive: true, force: true })
  console.log("media:contact-sheet skipped: restore the original pilot masters for this authoring tool")
  process.exit(0)
}
const hashes = await Promise.all(masters.map(sha256File))
const key = cacheKey("contact-sheet", hashes, ROUNDS, REGIONS, CROP, QUALITIES, TIERS.full, TIERS.zoom, WEBP, sharp.versions)
const cacheDir = path.join(CACHE_DIR, "contact-sheet", key)
const outDir = path.join(DEV_MEDIA_DIR, "contact-sheet")

if (!(await cached(path.join(cacheDir, "sheet.json")))) {
  await mkdir(cacheDir, { recursive: true })
  const rounds = await pool(ROUNDS, POOL, async (round, i) => {
    const master = masters[i]!
    const meta = await sharp(master).metadata()
    const native = { w: meta.width, h: meta.height }
    const full = tierSize("full", content.view, native)
    const variants: Array<{ label: string; tier: Item["tier"]; quality: number | null; size: { w: number; h: number }; image: Buffer; bytes: number | null }> = []
    const masterAt = async (size: { w: number; h: number }) =>
      size.w === native.w ? sharp(master).raw().toBuffer({ resolveWithObject: true }) : sharp(master).resize(size.w, size.h, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true })
    const fullRef = await masterAt(full)
    const zoomRef = await masterAt(native)
    variants.push({ label: `master at full size`, tier: "master", quality: null, size: full, image: await raw(fullRef), bytes: null })
    for (const q of [...new Set([...QUALITIES, TIERS.full.quality])].sort((a, b) => a - b)) {
      const webp = await sharp(fullRef.data, { raw: fullRef.info }).webp({ quality: q, ...WEBP }).toBuffer()
      variants.push({ label: `full q${q}`, tier: "full", quality: q, size: full, image: webp, bytes: webp.byteLength })
    }
    variants.push({ label: `master at native size`, tier: "master", quality: null, size: native, image: await raw(zoomRef), bytes: null })
    for (const q of [...new Set([...QUALITIES, TIERS.zoom.quality])].sort((a, b) => a - b)) {
      const webp = await sharp(zoomRef.data, { raw: zoomRef.info }).webp({ quality: q, ...WEBP }).toBuffer()
      variants.push({ label: `zoom q${q}`, tier: "zoom", quality: q, size: native, image: webp, bytes: webp.byteLength })
    }
    const regions = await Promise.all(
      REGIONS.map(async (region) => ({
        id: region.id,
        items: await Promise.all(
          variants.map(async (v): Promise<Item> => {
            const left = Math.round(Math.min(v.size.w - CROP, Math.max(0, region.x * v.size.w - CROP / 2)))
            const top = Math.round(Math.min(v.size.h - CROP, Math.max(0, region.y * v.size.h - CROP / 2)))
            const name = `${pad(round)}.${region.id}.${v.label.replaceAll(" ", "-")}.webp`
            const input = v.bytes === null ? sharp(v.image, { raw: { width: v.size.w, height: v.size.h, channels: 3 } }) : sharp(v.image)
            await input.extract({ left, top, width: CROP, height: CROP }).webp({ lossless: true }).toFile(path.join(cacheDir, name))
            const shipped = v.tier !== "master" && v.quality === TIERS[v.tier].quality
            return { label: v.label, tier: v.tier, quality: v.quality, shipped, bytes: v.bytes, src: `/dev-media/contact-sheet/${name}` }
          }),
        ),
      })),
    )
    return { round, natW: native.w, natH: native.h, regions }
  })
  const sheet: Sheet = { key, view: VIEW, crop: CROP, shipped: { full: TIERS.full.quality, zoom: TIERS.zoom.quality }, budgets: BUDGETS, rounds }
  await writeFile(path.join(cacheDir, "sheet.json"), `${JSON.stringify(sheet, null, 2)}\n`)
}

const sheet = JSON.parse(await readFile(path.join(cacheDir, "sheet.json"), "utf8")) as Sheet
await rm(outDir, { recursive: true, force: true })
await mkdir(outDir, { recursive: true })
await copyFile(path.join(cacheDir, "sheet.json"), path.join(outDir, "sheet.json"))
for (const r of sheet.rounds) {
  for (const g of r.regions) {
    for (const it of g.items) {
      const file = path.join(cacheDir, path.basename(it.src))
      await cached(file)
      await copyFile(file, path.join(outDir, path.basename(it.src)))
    }
  }
}
console.log(`media:contact-sheet ${sheet.rounds.length} frames × ${REGIONS.length} crops in ${seconds(started)}`)

async function raw(img: { data: Buffer; info: OutputInfo }): Promise<Buffer> {
  return img.info.channels === 3 ? img.data : sharp(img.data, { raw: img.info }).removeAlpha().raw().toBuffer()
}

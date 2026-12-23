import { stat } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { formatAnchor } from "../../src/model/anchor.ts"
import type { FrameSrc } from "../../src/model/types"
import { round } from "../../src/model/types"
import { exists } from "./derive"
import { BUDGETS, TIER_NAMES, tierSize, type Budgets, type TierName } from "./tiers"

// Megabytes as Pages and the budgets count them: 10^6 bytes.
export const mb = (bytes: number) => bytes / 1e6
const R = (n: number) => formatAnchor({ round: round(n), pos: 0 })

type StillsOptions = {
  view: { V_AspectW: number; V_AspectH: number }
  frames: Array<{ F_Round: number; F_NatW: number; F_NatH: number; F_Src: FrameSrc }>
  mediaDir: string
  // Required for original-backed builds; published catalogs validate master metadata on load.
  masters?: string[]
  budgets?: Budgets
}

export type StillsReport = { issues: string[]; bytes: Record<TierName, number>; maxZoom: number }

export async function verifyStills(opts: StillsOptions): Promise<StillsReport> {
  const scale = Math.max(1, opts.frames.length / 50)
  const budgets = opts.budgets ?? { thumb: BUDGETS.thumb * scale, mid: BUDGETS.mid * scale, full: BUDGETS.full * scale, zoomFrame: BUDGETS.zoomFrame }
  const issues: string[] = []
  const bytes: Record<TierName, number> = { thumb: 0, mid: 0, full: 0, zoom: 0 }
  let maxZoom = 0
  await Promise.all(
    opts.frames.map(async (f, i) => {
      const at = R(f.F_Round)
      if (opts.masters) {
        const master = await sharp(opts.masters[i]!).metadata()
        if (master.width !== f.F_NatW || master.height !== f.F_NatH) {
          issues.push(`${at}: F_NatW × F_NatH ${f.F_NatW} × ${f.F_NatH} is not the master's ${master.width} × ${master.height}`)
        }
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

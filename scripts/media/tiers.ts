export type TierName = "thumb" | "mid" | "full" | "zoom"
export type Tier = { short: number | "native"; quality: number }
export type Tiers = Record<TierName, Tier>
type Ratio = { V_AspectW: number; V_AspectH: number }
type Size = { w: number; h: number }

export const TIER_NAMES: readonly TierName[] = ["thumb", "mid", "full", "zoom"]

// `full` ships at q89, not the plan's q92: q92 totals 50.4 MB over the 50 HK frames, above the 45 MB budget,
// and q89 is the highest that fits (43.8 MB). Leo's picks from /dev/contact-sheet/ replace `full` and `zoom`.
export const TIERS: Tiers = {
  thumb: { short: 168, quality: 80 },
  mid: { short: 1008, quality: 90 },
  full: { short: 1344, quality: 89 },
  zoom: { short: "native", quality: 90 },
}

// Megabytes of 10^6 bytes: a whole tier over the 50 frames, and any one zoom frame.
export type Budgets = { thumb: number; mid: number; full: number; zoomFrame: number }
export const BUDGETS: Budgets = { thumb: 1.5, mid: 28, full: 45, zoomFrame: 3 }

// Keep the existing encode settings while bounding GPT Image (168/235 MB)
// and Krea (209/363 MB) separately from the Nano Banana pilot.
const sourceBudgets: Readonly<Record<string, Pick<Budgets, "mid" | "full">>> = {
  "hk.gpt-image": { mid: 50, full: 70 },
  "hk.krea": { mid: 30, full: 52.5 },
}

export function budgetsFor(key: string, rounds: number): Budgets {
  const scale = Math.max(1, rounds / 50)
  const limits = { ...BUDGETS, ...sourceBudgets[key] }
  return { thumb: limits.thumb * scale, mid: limits.mid * scale, full: limits.full * scale, zoomFrame: limits.zoomFrame }
}

export const WEBP = { effort: 6, smartSubsample: true } as const

// Each tier is set by its short side, and the view's ratio sets the long side.
export function tierSize(tier: TierName, view: Ratio, native: Size, tiers: Tiers = TIERS): Size {
  const { short } = tiers[tier]
  if (short === "native") return native
  const ratio = view.V_AspectW / view.V_AspectH
  return ratio <= 1 ? { w: short, h: Math.round(short / ratio) } : { w: Math.round(short * ratio), h: short }
}

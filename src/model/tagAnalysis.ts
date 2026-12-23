import taxonomy from "../../content/keyword-taxonomy.json" with { type: "json" }
import { isReviewedTag } from "./labels.ts"
import { seriesOf } from "./stats.ts"
import type { StatLabel, ViewManifest } from "./types.ts"

export type TagScope = "current" | "frames" | "models"
export type TagCategory = (typeof taxonomy.categories)[number]
export const tagCategories: readonly TagCategory[] = taxonomy.categories

const categories = new Map(taxonomy.tags.map((tag) => [tag.id, tag.category]))
// The original reviewed set is displayed without inventing detections for newly introduced targets.
// Its retired neon-sign label remains a sign, not a new neon-light detection.
const legacyCategories = new Map([["neon-sign", "signs-print"]])
export function categoryOf(label: StatLabel): string | undefined {
  return categories.get(label.L_Id) ?? legacyCategories.get(label.L_Id) ?? label.L_Category
}

export type TagSeries = {
  label: StatLabel
  category: string | undefined
  counts: number[]
  cumulative: number[]
  total: number
}
export type TagDataset = {
  manifest: ViewManifest
  tags: TagSeries[]
}

// Only curated, public box detections count. RAM++ tags and unboxed frame tags
// cannot stand in for reviewed taxonomy evidence. Reuse BBOX's confidence rules.
export function tagDataset(manifest: ViewManifest, labels: readonly StatLabel[], floor: number): TagDataset {
  const boxes = manifest.stats.filter((s) => s.S_Box !== undefined)
  const reviewed = manifest.view.V_ReviewedRounds ?? manifest.view.V_Rounds
  const tags = labels.filter(isReviewedTag).map((label) => {
    const counts = seriesOf(boxes, label.L_Id, reviewed, floor, manifest.run?.D_BoxThr ?? floor)
    let total = 0
    const cumulative = counts.map((n) => (total += n))
    return { label, category: categoryOf(label), counts, cumulative, total }
  })
  return { manifest, tags }
}

export function atRound(series: readonly number[], round: number): number {
  return series[Math.min(series.length, round) - 1] ?? 0
}

export type TagFigure = { label: StatLabel; category: string | undefined; count: number }
export function tagFigures(datasets: readonly TagDataset[], scope: TagScope, round: number, category: string | null): TagFigure[] {
  const figures = new Map<string, TagFigure>()
  for (const dataset of datasets) {
    for (const tag of dataset.tags) {
      if (category !== null && category !== tag.category) continue
      const count = scope === "current" ? atRound(tag.counts, round) : tag.total
      const prior = figures.get(tag.label.L_Id)
      if (prior) prior.count += count
      else figures.set(tag.label.L_Id, { label: tag.label, category: tag.category, count })
    }
  }
  return [...figures.values()].sort((a, b) => b.count - a.count)
}

export type CategoryFigure = { category: TagCategory; counts: number[]; total: number }
export function categoryFigures(datasets: readonly TagDataset[]): CategoryFigure[] {
  // A category absent from the reviewed keyword list is untested, not a zero.
  return tagCategories.flatMap((category) => {
    if (!datasets.some((d) => d.tags.some((t) => t.category === category.id))) return []
    const counts = datasets.map((d) => d.tags.reduce((n, t) => n + (t.category === category.id ? t.total : 0), 0))
    return [{ category, counts, total: counts.reduce((a, b) => a + b, 0) }]
  }).sort((a, b) => b.total - a.total)
}

// Cross-model totals are only comparable for the same reviewed taxonomy.
// Never silently turn an absent view or a different taxonomy into a zero.
export function comparableRun(a: ViewManifest, b: ViewManifest): boolean {
  return (a.view.V_ReviewedRounds ?? a.view.V_Rounds) === a.view.V_Rounds && (b.view.V_ReviewedRounds ?? b.view.V_Rounds) === b.view.V_Rounds && !!a.run && !!b.run && a.view.V_Place === b.view.V_Place &&
    (a.view.V_Key === b.view.V_Key || (!!a.run.D_Taxonomy && a.run.D_Taxonomy === b.run.D_Taxonomy))
}

// Use the full timeline's highest visible total so the scale adapts to
// filters, not playback. An even ceiling gives an integral midpoint tick.
export function chartMaximum(tags: readonly Pick<TagSeries, "total">[]): number {
  return Math.max(2, Math.ceil(tags.reduce((max, tag) => Math.max(max, tag.total), 0) / 2) * 2)
}

// Interpolate the displayed segment at a normalized x coordinate. Tooltip
// anchors follow the same scale as the drawn line after a filter change.
export function cumulativeYAt(values: readonly number[], x: number, max: number): number {
  const p = Math.max(0, Math.min(1, x)) * Math.max(0, values.length - 1)
  const i = Math.floor(p)
  const value = values[i] ?? 0
  return 1 - (value + ((values[i + 1] ?? value) - value) * (p - i)) / Math.max(1, max)
}

// Shared count scale: all lines are accumulated detections, not individually normalised.
export function cumulativePath(values: readonly number[], w: number, h: number, max: number): string {
  if (!values.length) return ""
  const fmt = (n: number) => String(Math.round(n * 100) / 100)
  const path = values.map((v, i) => {
    const x = i / Math.max(1, values.length - 1) * w
    return `${i ? "L" : "M"}${fmt(x)},${fmt(h - v / Math.max(1, max) * h)}`
  }).join("")
  return values.length === 1 ? `${path}H${w}` : path
}

// The top five at the current playhead are fully opaque, then ranks
// decline linearly until the final detected tag reaches 30%.
export function rankOpacity(rank: number, length: number): number {
  return rank < 5 ? 1 : Math.max(0.3, 1 - 0.7 * (rank - 4) / Math.max(1, length - 5))
}
export function chartRanks(tags: readonly TagSeries[], round: number): { tag: TagSeries; opacity: number }[] {
  const seen = tags.filter((t) => t.total > 0).sort((a, b) => atRound(b.cumulative, round) - atRound(a.cumulative, round))
  return seen.map((tag, rank) => ({ tag, opacity: rankOpacity(rank, seen.length) }))
}

// Hit-test the drawn line segments in screen pixels, not their SVG viewBox
// units. Only the segments within the pointer's tolerance need inspecting.
// Ties follow the provided order (the top-ranked line is painted on top).
export function nearestTagLine(tags: readonly TagSeries[], size: { width: number; height: number; max: number }, x: number, y: number, tolerance = 8): TagSeries | undefined {
  const { width, height, max } = size
  if (width <= 0 || height <= 0 || x < 0 || x > width || y < 0 || y > height) return undefined
  let closest: TagSeries | undefined
  let best = tolerance ** 2
  for (const tag of tags) {
    const values = tag.cumulative
    if (!values.length || tag.total <= 0) continue
    const step = width / Math.max(1, values.length - 1)
    const first = Math.max(0, Math.floor((x - tolerance) / step))
    const last = Math.min(Math.max(0, values.length - 2), Math.floor((x + tolerance) / step))
    for (let i = first; i <= last; i++) {
      const ax = i * step, ay = height * (1 - values[i]! / max)
      const dx = step, dy = height * (values[i]! - (values[i + 1] ?? values[i]!)) / max
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
      const distance = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2
      if (distance < best) {
        best = distance
        closest = tag
      }
    }
  }
  return closest
}

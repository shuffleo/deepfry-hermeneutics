import type { Settings } from "../settings/registry.ts"
import type { Measure, MetricSpec, MetricTab } from "./types.ts"

// Every spec names a measure the view holds, and every measure has a spec to name it on screen.
export function checkMetrics(issues: string[], prefix: string, specs: readonly MetricSpec[], measures: readonly Measure[]) {
  const ids = new Set<string>()
  const orders = new Map<MetricTab, Set<number>>()
  specs.forEach((s, i) => {
    const path = `${prefix}metrics.${i}`
    if (ids.has(s.G_Id)) issues.push(`${prefix}metrics: "${s.G_Id}" appears twice`)
    ids.add(s.G_Id)
    const tab = orders.get(s.G_Tab) ?? new Set()
    if (tab.has(s.G_Order)) issues.push(`${path}.G_Order: ${s.G_Order} is taken on the ${s.G_Tab} tab`)
    orders.set(s.G_Tab, tab.add(s.G_Order))
    if (!measures.some((g) => g.G_Id === s.G_Id)) issues.push(`${path}.G_Id: "${s.G_Id}" is not a measure; run pnpm analysis:measure`)
  })
  for (const g of measures) if (!ids.has(g.G_Id)) issues.push(`${prefix}metrics: measure "${g.G_Id}" has no spec in content/metrics.json`)
}

// A tab's metrics in their on-screen order, which is also their order on the chart.
export function metricsOn(specs: readonly MetricSpec[], tab: MetricTab): MetricSpec[] {
  return specs.filter((s) => s.G_Tab === tab).toSorted((a, b) => a.G_Order - b.G_Order)
}

export type SimilarityMode = Settings["metrics.similarity"]

// Decision 4: Similarity is stored as SSIM, 1 = identical to frame 01; "inverse" shows 1 - SSIM, 0 = identical.
export function shownValue(id: string, value: number, similarity: SimilarityMode): number {
  return id === "similarity" && similarity === "inverse" ? 1 - value : value
}

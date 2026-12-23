import type { Settings } from "../settings/registry.ts"
import { unreachable } from "./unreachable.ts"
import type { Measure, MetricSpec, MetricTab } from "./types.ts"

// Every spec names a measure the view holds, and every measure has a spec to name it on screen.
export function checkMetrics(issues: string[], prefix: string, specs: readonly MetricSpec[], measures: readonly Measure[], pending = false) {
  const ids = new Set<string>()
  const orders = new Map<MetricTab, Set<number>>()
  specs.forEach((s, i) => {
    const path = `${prefix}metrics.${i}`
    if (ids.has(s.G_Id)) issues.push(`${prefix}metrics: "${s.G_Id}" appears twice`)
    ids.add(s.G_Id)
    const tab = orders.get(s.G_Tab) ?? new Set()
    if (tab.has(s.G_Order)) issues.push(`${path}.G_Order: ${s.G_Order} is taken on the ${s.G_Tab} tab`)
    orders.set(s.G_Tab, tab.add(s.G_Order))
    if (!pending && !measures.some((g) => g.G_Id === s.G_Id)) issues.push(`${path}.G_Id: "${s.G_Id}" is not a measure; run pnpm analysis:measure`)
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

export type Third = "logs" | "contrast" | "counts" | "four" | "five"
export type ScreenTab = "color" | "decay" | "contrast" | "counts" | "logs"
export type Names = "figma" | "narrative" | "both"

// PN3: COLOR and DECAY, then the third tab panel.third picks, both CONTRAST and LOGS, or those and the box labels'
// COUNTS too.
export function screenTabs(third: Third): ScreenTab[] {
  switch (third) {
    case "logs":
    case "contrast":
    case "counts":
      return ["color", "decay", third]
    case "four":
      return ["color", "decay", "contrast", "logs"]
    case "five":
      return ["color", "decay", "contrast", "logs", "counts"]
    default:
      return unreachable(third)
  }
}

// PN4: the three readouts a metric tab shows. CONTRAST shows the first three of the hidden measures.
export function readoutsOn(specs: readonly MetricSpec[], tab: "color" | "decay" | "contrast"): MetricSpec[] {
  return metricsOn(specs, tab === "contrast" ? "hidden" : tab).slice(0, 3)
}

// G_Digits decimals, rounding the value as written half up, so 0.5225 prints 0.523 where toFixed's binary value would
// print 0.522. A "%" unit is stored as 0..1 and printed times 100 with its sign. Never prints -0.
export function formatReadout(spec: Pick<MetricSpec, "G_Unit" | "G_Digits">, value: number): string {
  const d = spec.G_Digits
  const n = spec.G_Unit === "%" ? shift(value, 2) : value
  const rounded = shift(Math.round(shift(n, d)), -d)
  const text = (rounded === 0 ? 0 : rounded).toFixed(d)
  return spec.G_Unit === "%" ? `${text}%` : text
}

// n × 10^k on the number as written, which also reads exponent forms like 1e-7.
function shift(n: number, k: number): number {
  const [m, e = "0"] = String(n).split("e")
  return Number(`${m}e${Number(e) + k}`)
}

// PN6: Figma's label, the narrative's name where it has one, or Figma's label on screen with both in the card.
export function readoutName(spec: Pick<MetricSpec, "G_Name" | "G_Alias">, names: Names): string {
  return names === "narrative" ? (spec.G_Alias ?? spec.G_Name) : spec.G_Name
}

export function cardTitle(spec: Pick<MetricSpec, "G_Name" | "G_Alias">, names: Names): string {
  return names === "both" && spec.G_Alias ? `${spec.G_Name} · ${spec.G_Alias}` : readoutName(spec, names)
}

// PN5: a card's Higher and Lower lines open on their word, in bold, once: in place where the line starts with it
// ("Higher means…"), and ahead of the line where it doesn't ("Higher: More vivid…").
export type Side = "Higher" | "Lower"
export function sideLine(side: Side, text: string): { side: Side; rest: string } {
  return { side, rest: new RegExp(`^${side}\\b`).test(text) ? text.slice(side.length) : `: ${text}` }
}

// PN7: the frames whose step SSIM to the frame before falls below chart.ruptureBelow, numbered from 1.
export function ruptures(stepSsim: readonly number[], below: number): number[] {
  return stepSsim.flatMap((v, i) => (v < below ? [i + 1] : []))
}

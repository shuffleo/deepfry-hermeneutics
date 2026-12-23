import type { Measure, Template } from "./types.ts"

// Matsuda's hue templates, as analysis/measure.py names them.
export const TEMPLATES = ["i", "V", "L", "I", "T", "Y", "X"] as const satisfies readonly Template[]

export function checkMeasures(issues: string[], prefix: string, rounds: number, measures: readonly Measure[], pending = false) {
  const seen = new Set<string>()
  measures.forEach((g, i) => {
    const path = `${prefix}measures.${i}`
    if (seen.has(g.G_Id)) issues.push(`${prefix}measures: "${g.G_Id}" appears twice`)
    seen.add(g.G_Id)
    const validPrefix = pending && g.G_Through === g.G_Values.length && g.G_Through > 0 && g.G_Through < rounds
    if (g.G_Through !== undefined && !validPrefix) issues.push(`${path}.G_Through: only an explicit shorter prefix of pending analysis is allowed`)
    if (g.G_Values.length !== rounds && !validPrefix) issues.push(`${path}.G_Values: ${g.G_Values.length} values for ${rounds} rounds`)
    if (!g.G_Values.every(Number.isFinite)) issues.push(`${path}.G_Values: every value must be a finite number`)
    if (g.G_Fit && g.G_Fit.length !== rounds) issues.push(`${path}.G_Fit: ${g.G_Fit.length} templates for ${rounds} rounds`)
  })
}

export function measureOf(measures: readonly Measure[], id: string): Measure | undefined {
  return measures.find((g) => g.G_Id === id)
}

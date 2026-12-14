import { axisOf } from "./anchor.ts"
import type { Anchor } from "./types.ts"

const fmt = (n: number) => String(Math.round(n * 100) / 100)

// ST5: one value per round as an SVG path across a w × h box, scaled between the series' own lowest and highest values,
// with low values at the bottom. A flat series runs along the middle.
export function linePath(values: readonly number[], w: number, h: number): string {
  if (values.length < 2) return ""
  const lo = Math.min(...values)
  const span = Math.max(...values) - lo
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w
      const y = span > 0 ? h - ((v - lo) / span) * h : h / 2
      return `${i ? "L" : "M"}${fmt(x)},${fmt(y)}`
    })
    .join("")
}

// The playhead's share of the line, 0 at the first round and 1 at the last.
export function markerAt(at: Anchor, rounds: number): number {
  return rounds > 1 ? axisOf(at) / (rounds - 1) : 0
}

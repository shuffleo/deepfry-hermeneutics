import { round, type Anchor } from "./types.ts"

const ANCHOR = /^R(\d{2,})(?:\+(0\.\d{2}))?$/

export function formatAnchor(a: Anchor): string {
  const r = String(a.round).padStart(2, "0")
  const hundredths = Math.floor(a.pos * 100 + 1e-9)
  if (hundredths <= 0) return `R${r}`
  return `R${r}+0.${String(hundredths).padStart(2, "0")}`
}

export function isAnchorText(text: string): boolean {
  const m = ANCHOR.exec(text)
  return m !== null && Number(m[1]) >= 1
}

export function parseAnchor(text: string): Anchor {
  const m = ANCHOR.exec(text)
  if (!m || Number(m[1]) < 1) throw new Error(`"${text}" is not an anchor like R07 or R07+0.50`)
  return { round: round(Number(m[1])), pos: m[2] ? Number(m[2]) : 0 }
}

// The frame axis puts round r at r - 1, so a transition is the unit interval after its frame.
export function axisOf(a: Anchor): number {
  return a.round - 1 + a.pos
}

export function anchorOfAxis(x: number): Anchor {
  const whole = Math.floor(x + 1e-9)
  const pos = x - whole
  return { round: round(whole + 1), pos: pos < 1e-9 ? 0 : pos }
}

export function compareAnchors(a: Anchor, b: Anchor): number {
  return axisOf(a) - axisOf(b)
}

import type { Point, Rect } from "./geometry.ts"

// A drawn box and its label chip, in stage pixels, in the order they paint: later ones show on top.
export type BoxTarget = { box: Rect; chip: Rect | null }

const within = (r: Rect, p: Point, pad = 0) => p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad

// Near the outline: within edgePx of it, inside or out.
const onOutline = (r: Rect, p: Point, edgePx: number) =>
  within(r, p, edgePx) && !(p.x > r.x + edgePx && p.x < r.x + r.w - edgePx && p.y > r.y + edgePx && p.y < r.y + r.h - edgePx)

// Which box a pointer at p means where boxes overlap, the same whatever the page's stacking: a chip under it, then an
// outline near it, then the smallest box around it. Within each, the smallest box, and between equals the one that
// paints on top. The box held already stays while its chip or outline is still under the pointer, so raising it
// never hands the pointer to the box it now covers.
export function pickBox(targets: readonly BoxTarget[], p: Point, edgePx: number, held: number | null = null): number | null {
  const all = targets.map((_, i) => i)
  const chips = all.filter((i) => targets[i]!.chip !== null && within(targets[i]!.chip!, p))
  const outlines = all.filter((i) => onOutline(targets[i]!.box, p, edgePx))
  if (held !== null && (chips.includes(held) || outlines.includes(held))) return held
  const area = (i: number) => targets[i]!.box.w * targets[i]!.box.h
  for (const tier of [chips, outlines, all.filter((i) => within(targets[i]!.box, p))]) {
    if (tier.length) return tier.reduce((best, i) => (area(i) < area(best) || (area(i) === area(best) && i > best) ? i : best))
  }
  return null
}

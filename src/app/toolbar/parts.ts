import { collectParts, type Part } from "../parts"

// L7: Record at the start of the panel's toolbar row, the LOUPE, BBOX and ABOUT group at its end. L8: a part with
// `bar` also sits in the sheet's top bar, on that side and in that order, since the sheet has no toolbar row.
export const TOOLBAR_SLOTS = ["start", "end"] as const
export type ToolbarSlot = (typeof TOOLBAR_SLOTS)[number]
export type ToolbarPart = Part<ToolbarSlot> & { bar?: { side: ToolbarSlot; order: number } }

// Part files are .tsx; this collector is excluded.
export const TOOLBAR: ToolbarPart[] = collectParts(import.meta.glob(["./*.tsx", "!./*.test.tsx"], { eager: true }), TOOLBAR_SLOTS)

export function barParts(side: ToolbarSlot): ToolbarPart[] {
  return TOOLBAR.filter((p) => p.bar?.side === side).sort((a, b) => a.bar!.order - b.bar!.order)
}

import { collectParts, type Part } from "../parts"

// "image" overlays sit in frame units over the drawn image (boxes, a note's loupe); "stage" ones cover the whole stage.
export const OVERLAY_SLOTS = ["image", "stage"] as const
export type OverlaySlot = (typeof OVERLAY_SLOTS)[number]
export type Overlay = Part<OverlaySlot>

export const OVERLAYS = collectParts(import.meta.glob(["./*.tsx", "!./*.test.tsx"], { eager: true }), OVERLAY_SLOTS)

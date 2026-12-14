import { collectParts, type Part } from "../parts"

// TR1: the LCD and meter at the start, previous, play and next in the centre, the toggles at the end.
export const TRANSPORT_SLOTS = ["start", "center", "end"] as const
export type TransportSlot = (typeof TRANSPORT_SLOTS)[number]
export type TransportPart = Part<TransportSlot>

// Part files are .tsx; this collector and the row itself are excluded.
export const TRANSPORT = collectParts(
  import.meta.glob(["./*.tsx", "!./Transport.tsx", "!./*.test.tsx"], { eager: true }),
  TRANSPORT_SLOTS,
)

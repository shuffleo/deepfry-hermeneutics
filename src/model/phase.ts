import type { PlayerState } from "./player.ts"
import { ms, round, type Round } from "./types.ts"
import { unreachable } from "./unreachable.ts"

export const OUTRO_VARIANTS = ["stack-grid", "magnify-trail", "spiral", "depth", "contact-sheet", "mahjong", "crt-off"] as const
export type OutroVariant = (typeof OUTRO_VARIANTS)[number]

export type IntroStep = "typing" | "ready" | "sending" | "developing"

export type Phase =
  | { tag: "intro"; round: Round; step: IntroStep; auto: boolean }
  | { tag: "outro"; variant: OutroVariant; step: "running" | "awaiting-tap" }
  | { tag: "editor"; panel: "notes" | "stats"; aboutOpen: boolean; playedThrough: boolean }

export type PhaseEvent =
  | { type: "TYPED" }
  | { type: "SEND" }
  | { type: "SENT" }
  | { type: "DEVELOPED" }
  | { type: "OUTRO_DONE" }
  | { type: "TAP" }
  | { type: "SKIP" }
  | { type: "ENDED" }
  | { type: "PANEL"; panel: "notes" | "stats" }
  | { type: "ABOUT"; open: boolean }

export type PhaseOptions = { rounds: number; variant: OutroVariant }

// Rounds 1 and 2 are sent by hand; auto sending starts after the second send.
const MANUAL_ROUNDS = 2

export const INTRO_START: Phase = { tag: "intro", round: round(1), step: "typing", auto: false }
export const EDITOR_START: Phase = { tag: "editor", panel: "notes", aboutOpen: false, playedThrough: false }

export function phase(p: Phase, e: PhaseEvent, opts: PhaseOptions): Phase {
  switch (e.type) {
    case "SKIP":
      return p.tag === "editor" ? p : EDITOR_START
    case "TYPED":
      return p.tag === "intro" && p.step === "typing" ? { ...p, step: "ready" } : p
    case "SEND":
      return p.tag === "intro" && p.step === "ready" ? { ...p, step: "sending" } : p
    case "SENT":
      return p.tag === "intro" && p.step === "sending" ? { ...p, step: "developing" } : p
    case "DEVELOPED": {
      if (p.tag !== "intro" || p.step !== "developing") return p
      if (p.round >= opts.rounds) return { tag: "outro", variant: opts.variant, step: "running" }
      const next = round(p.round + 1)
      return { tag: "intro", round: next, step: "typing", auto: next > MANUAL_ROUNDS }
    }
    case "OUTRO_DONE":
      return p.tag === "outro" && p.step === "running" ? { ...p, step: "awaiting-tap" } : p
    case "TAP":
      return p.tag === "outro" && p.step === "awaiting-tap" ? EDITOR_START : p
    case "ENDED":
      return p.tag === "editor" && !p.playedThrough ? { ...p, playedThrough: true } : p
    case "PANEL":
      return p.tag === "editor" && p.panel !== e.panel ? { ...p, panel: e.panel } : p
    case "ABOUT":
      return p.tag === "editor" && p.aboutOpen !== e.open ? { ...p, aboutOpen: e.open } : p
    default:
      return unreachable(e)
  }
}

export type Session = { phase: Phase; player: PlayerState }

// SKIP lands in the editor paused at 0 and is ignored once there.
export function skip(s: Session): Session {
  if (s.phase.tag === "editor") return s
  return { phase: EDITOR_START, player: s.player.tag === "loading" ? s.player : { tag: "paused", at: ms(0) } }
}

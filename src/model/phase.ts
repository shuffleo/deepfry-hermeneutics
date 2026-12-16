import type { PlayerState } from "./player.ts"
import { ms, round, type Round } from "./types.ts"
import { unreachable } from "./unreachable.ts"

export type IntroStep = "typing" | "ready" | "sending" | "developing" | "scrolling" | "holding"
// The images gather into one stack and spread from it into a grid (OT1, OT4), which rests over "Show Analysis" until
// a tap (OT2); then the camera pans down to the analyzer, carrying frame 01 from the grid onto the stage (OT3).
export type OutroStep = "gathering" | "resting" | "panning"

export type Phase =
  | { tag: "intro"; round: Round; step: IntroStep; auto: boolean }
  | { tag: "outro"; step: OutroStep }
  | { tag: "editor"; panel: "notes" | "stats"; aboutOpen: boolean; playedThrough: boolean }

export type PhaseEvent =
  | { type: "TYPED" }
  | { type: "SEND" }
  | { type: "SENT" }
  | { type: "DEVELOPED" }
  | { type: "SCROLLED" }
  | { type: "REVEAL_LAST" }
  | { type: "OUTRO_DONE" }
  | { type: "TAP" }
  | { type: "LANDED" }
  | { type: "SKIP" }
  | { type: "ENDED" }
  | { type: "PANEL"; panel: "notes" | "stats" }
  | { type: "ABOUT"; open: boolean }

export type PhaseOptions = { rounds: number }

const MANUAL_ROUNDS = 2
export const FIRST_FAST_ROUND = 5
export const FAST_CHATS = 44

export const INTRO_START: Phase = { tag: "intro", round: round(1), step: "typing", auto: false }
export const OUTRO_START: Phase = { tag: "outro", step: "gathering" }
export const EDITOR_START: Phase = { tag: "editor", panel: "notes", aboutOpen: false, playedThrough: false }

export function phase(p: Phase, e: PhaseEvent, opts: PhaseOptions): Phase {
  switch (e.type) {
    case "SKIP":
      return p.tag === "editor" ? p : EDITOR_START
    case "TYPED":
      return p.tag === "intro" && p.step === "typing" ? { ...p, step: "ready" } : p
    case "SEND":
      if (p.tag !== "intro" || p.step !== "ready") return p
      return { ...p, step: "sending" }
    case "SENT":
      return p.tag === "intro" && p.step === "sending" ? { ...p, step: "developing" } : p
    case "DEVELOPED": {
      if (p.tag !== "intro" || p.step !== "developing") return p
      if (p.round >= opts.rounds) return OUTRO_START
      const next = round(p.round + 1)
      return { tag: "intro", round: next, step: next === FIRST_FAST_ROUND ? "scrolling" : "typing", auto: next > MANUAL_ROUNDS }
    }
    case "SCROLLED":
      return p.tag === "intro" && p.step === "scrolling" ? { ...p, round: round(opts.rounds), step: "holding" } : p
    case "REVEAL_LAST":
      return p.tag === "intro" && p.step === "holding" ? { ...p, step: "developing" } : p
    case "OUTRO_DONE":
      return p.tag === "outro" && p.step === "gathering" ? { ...p, step: "resting" } : p
    case "TAP":
      return p.tag === "outro" && p.step === "resting" ? { ...p, step: "panning" } : p
    // Under reduced motion the outro lands from the gather, as its crossfade; otherwise only the pan lands.
    case "LANDED":
      return p.tag === "outro" && p.step !== "resting" ? EDITOR_START : p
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

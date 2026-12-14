import { devFlag } from "@/dev/flag"
import { EDITOR_START, INTRO_START, OUTRO_VARIANTS, phase, type OutroVariant, type Phase, type PhaseEvent, type PhaseOptions } from "@/model/phase"
import type { Round } from "@/model/types"

// Marks a visit that reached the editor, for intro.everyVisit off.
export const SEEN_KEY = "hk-maxxing:intro-seen"

type Visit = { everyVisit: boolean; seen: boolean; variant: OutroVariant }

// `?intro=skip` opens the editor as if "Skip intro" had been pressed at once; specs and the probe page use it. With the
// developer flag, `?intro=outro` opens on round 50 developed, as the outro starts.
export function introStart(search: string, o: Visit): Phase {
  const at = new URLSearchParams(search).get("intro")
  if (at === "skip") return EDITOR_START
  if (at === "outro" && devFlag(search)) return { tag: "outro", variant: o.variant, step: "running" }
  return !o.everyVisit && o.seen ? EDITOR_START : INTRO_START
}

// OT1: outro.variant, or `?outro=<id>` with the developer flag.
export function outroVariant(search: string, setting: OutroVariant): OutroVariant {
  const asked = new URLSearchParams(search).get("outro")
  return devFlag(search) && OUTRO_VARIANTS.includes(asked as OutroVariant) ? (asked as OutroVariant) : setting
}

// Send takes a press only once the prompt has typed out, and only in the two rounds sent by hand.
export function canSend(p: Phase): boolean {
  return p.tag === "intro" && p.step === "ready" && !p.auto
}

// AX3: what the live region says as a send goes.
export function sentText(r: Round): string {
  return `Prompt ${r} sent. Image ${String(r).padStart(2, "0")} is developing.`
}

// AX3's other two: the start of the automatic rounds and the end. Nothing is said per round.
export const AUTO_TEXT = "Rounds 3 to 50 now send on their own."

export function doneText(last: Round): string {
  return `Round ${last}. The editor is ready.`
}

// The page under the root URL: the phase, which run of the intro is on screen (a replay starts a new one), whether
// the editor is mounted, and whether the intro is, which it stays while it fades out over the editor. The editor
// mounts under the intro once the rounds send on their own, so the outro can land on it.
export type Home = { phase: Phase; run: number; editor: boolean; intro: boolean }
export type Replay = "intro" | "outro"
export type HomeEvent = PhaseEvent | { type: "REPLAY"; from?: Replay } | { type: "GONE" }

const underIntro = (p: Phase) => p.tag !== "intro" || p.auto

export function homeStart(search: string, o: Visit): Home {
  const p = introStart(search, o)
  return { phase: p, run: 0, editor: underIntro(p), intro: p.tag !== "editor" }
}

export function home(s: Home, e: HomeEvent, opts: PhaseOptions): Home {
  if (e.type === "REPLAY") {
    const p: Phase = e.from === "outro" ? { tag: "outro", variant: opts.variant, step: "running" } : INTRO_START
    return { phase: p, run: s.run + 1, editor: s.editor || underIntro(p), intro: true }
  }
  if (e.type === "GONE") return s.intro ? { ...s, intro: false } : s
  const next = phase(s.phase, e, opts)
  return next === s.phase ? s : { ...s, phase: next, editor: s.editor || underIntro(next) }
}

const replays = new Set<(from: Replay) => void>()

export function onReplay(fn: (from: Replay) => void): () => void {
  replays.add(fn)
  return () => {
    replays.delete(fn)
  }
}

// The pane's "Replay intro".
export function replayIntro(): void {
  for (const fn of replays) fn("intro")
}

// The pane's "Replay outro" (OT1): the chosen variant again, from round 50 developed.
export function replayOutro(): void {
  for (const fn of replays) fn("outro")
}

export function readSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === "1"
  } catch {
    return false
  }
}

export function markSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, "1")
  } catch {
    // Private browsing can refuse writes; the intro then plays again next time.
  }
}

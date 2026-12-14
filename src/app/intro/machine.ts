import { EDITOR_START, INTRO_START, phase, type Phase, type PhaseEvent, type PhaseOptions } from "@/model/phase"
import type { Round } from "@/model/types"

// Marks a visit that reached the editor, for intro.everyVisit off.
export const SEEN_KEY = "hk-maxxing:intro-seen"

// `?intro=skip` opens the editor as if "Skip intro" had been pressed at once; specs and the probe page use it.
export function introStart(search: string, o: { everyVisit: boolean; seen: boolean }): Phase {
  if (new URLSearchParams(search).get("intro") === "skip") return EDITOR_START
  return !o.everyVisit && o.seen ? EDITOR_START : INTRO_START
}

// Send takes a press only once the prompt has typed out, and only in the two rounds sent by hand.
export function canSend(p: Phase): boolean {
  return p.tag === "intro" && p.step === "ready" && !p.auto
}

// AX3: what the live region says as a send goes.
export function sentText(r: Round): string {
  return `Prompt ${r} sent. Image ${String(r).padStart(2, "0")} is developing.`
}

// The page under the root URL: the phase, which run of the intro is on screen (a replay starts a new one), whether
// the editor is mounted, and whether the intro is, which it stays while it fades out over the editor.
export type Home = { phase: Phase; run: number; editor: boolean; intro: boolean }
export type HomeEvent = PhaseEvent | { type: "REPLAY" } | { type: "GONE" }

export function homeStart(search: string, o: { everyVisit: boolean; seen: boolean }): Home {
  const p = introStart(search, o)
  return { phase: p, run: 0, editor: p.tag === "editor", intro: p.tag !== "editor" }
}

export function home(s: Home, e: HomeEvent, opts: PhaseOptions): Home {
  if (e.type === "REPLAY") return { phase: INTRO_START, run: s.run + 1, editor: s.editor, intro: true }
  if (e.type === "GONE") return s.intro ? { ...s, intro: false } : s
  const next = phase(s.phase, e, opts)
  return next === s.phase ? s : { ...s, phase: next, editor: s.editor || next.tag === "editor" }
}

const replays = new Set<() => void>()

export function onReplay(fn: () => void): () => void {
  replays.add(fn)
  return () => {
    replays.delete(fn)
  }
}

// The pane's "Replay intro".
export function replayIntro(): void {
  for (const fn of replays) fn()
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

import { compareAnchors } from "./anchor.ts"
import { msOf, type Timeline } from "./timeline.ts"
import type { Ms, Note } from "./types.ts"

export function activeNote(notes: readonly Note[], tl: Timeline, t: Ms): Note | null {
  let best: Note | null = null
  let bestAt = -Infinity
  for (const n of notes) {
    const at = msOf(tl, n.N_At)
    if (at <= t && at >= bestAt) {
      best = n
      bestAt = at
    }
  }
  return best
}

// PN9: findings in reading order, by anchor and then as listed.
export function findingOrder(notes: readonly Note[]): Note[] {
  return [...notes].sort((a, b) => compareAnchors(a.N_At, b.N_At))
}

// PN10: the findings at the anchor of the latest one the playhead has reached. Several can share an anchor.
export function findingsAt(notes: readonly Note[], tl: Timeline, t: Ms): Note[] {
  const last = activeNote(notes, tl, t)
  return last ? notes.filter((n) => compareAnchors(n.N_At, last.N_At) === 0) : []
}

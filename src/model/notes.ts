import { msOf, type Timeline } from "./timeline"
import type { Ms, Note } from "./types"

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

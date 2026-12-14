import { useSyncExternalStore } from "react"
import { activeNote, findingsAt } from "@/model/notes"
import { anchorAt } from "@/model/timeline"
import type { Ms } from "@/model/types"
import { useNotes } from "../annotate"
import { useEditor } from "../context"

// A value read from the playhead on every player change but rendered only when it changes, so the lists and rows
// render at an anchor or a frame rather than on every display frame of play.
function usePlayheadValue<T extends string | number | null>(read: (at: Ms) => T): T {
  const { player } = useEditor()
  const get = () => read(player.snapshot().at)
  return useSyncExternalStore(player.subscribe, get, get)
}

// PN2: the id of the note at the playhead.
export function useActiveNote(): string | null {
  const { timeline } = useEditor()
  const notes = useNotes()
  return usePlayheadValue((at) => activeNote(notes, timeline, at)?.N_Id ?? null)
}

// PN2: the ids of every finding on the anchor the playhead has reached, space-separated so the value compares equal
// while it holds.
export function useActiveFindings(): string {
  const { timeline } = useEditor()
  const notes = useNotes()
  return usePlayheadValue((at) =>
    findingsAt(notes, timeline, at)
      .map((n) => n.N_Id)
      .join(" "),
  )
}

// ST3: the frame the playhead has reached, so the counts change when it reaches the next.
export function useReachedRound(): number {
  const { timeline } = useEditor()
  return usePlayheadValue((at) => anchorAt(timeline, at).round)
}

// ST7: the frame the playhead rests on, or 0 between frames, where the boxes hide.
export function useOnFrame(): number {
  const { timeline } = useEditor()
  return usePlayheadValue((at) => {
    const a = anchorAt(timeline, at)
    return a.pos === 0 ? a.round : 0
  })
}

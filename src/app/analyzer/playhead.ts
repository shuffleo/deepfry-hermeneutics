import { useSyncExternalStore } from "react"
import { fadeMs } from "@/engine/config"
import { activeNote, findingsAt } from "@/model/notes"
import { boxedRound } from "@/model/stats"
import { anchorAt } from "@/model/timeline"
import type { Ms } from "@/model/types"
import { useSettings } from "@/settings/store"
import { useNotes } from "../annotate"
import { useEditor } from "../context"
import { REDUCED_MOTION } from "../loupe"
import { useMedia } from "../useMedia"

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

// ST3: the frame the stage shows whole, whose boxes BBOX draws, playing or paused, or 0 while it crossfades or a scrub
// carries it across frames.
export function useBoxedRound(): number {
  const { player, timeline } = useEditor()
  const reduced = useMedia(REDUCED_MOTION)
  const fade = fadeMs(useSettings(), reduced)
  const get = () => {
    const { state, at } = player.snapshot()
    return boxedRound(timeline, state.tag, at, fade)
  }
  return useSyncExternalStore(player.subscribe, get, get)
}

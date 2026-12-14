import { useSyncExternalStore } from "react"
import type { Player } from "@/engine/player"
import { inspect, type Inspect } from "@/model/inspect"
import { buildTimeline, msOf } from "@/model/timeline"
import type { Area, Note, ViewManifest } from "@/model/types"
import { useEditor } from "../context"

export type Inspector = {
  state(): Inspect
  subscribe(fn: () => void): () => void
  // PN3: fast-scrubs to the note's anchor and, when it has an area, inspects it.
  tapNote(note: Note): void
  // ST7: marks a label's boxes, or clears them on a second tap.
  tapStat(label: string): void
  escape(): void
  // PN4: the inspected note's area once its fast scrub has landed on the anchor, for the loupe to show.
  shownNote(): { id: string; area: Area } | null
}

const NONE: Inspect = { tag: "none" }

export function createInspector(player: Player, manifest: ViewManifest): Inspector {
  const tl = buildTimeline(manifest.transitions)
  const notes = new Map(manifest.notes.map((n) => [n.N_Id, n]))
  let state: Inspect = NONE
  // The inspected note's scrub has landed on its anchor; from then on, leaving the anchor clears it.
  let landed = false
  const listeners = new Set<() => void>()

  const commit = (next: Inspect, nextLanded = false) => {
    if (next === state && nextLanded === landed) return
    state = next
    landed = nextLanded
    for (const fn of listeners) fn()
  }

  // A note's inspection waits for its scrub to land paused on the anchor; landing anywhere else, or into playback, ends it.
  const follow = () => {
    if (state.tag !== "note") return
    const note = notes.get(state.id)
    if (!note) return commit(NONE)
    const { state: ps, at } = player.snapshot()
    const onAnchor = Math.abs(at - msOf(tl, note.N_At)) < 0.5
    if (landed) {
      if (!onAnchor) commit(inspect(state, { type: "LEFT_NOTE", id: note.N_Id }))
    } else if (ps.tag !== "settling") {
      commit(ps.tag === "paused" && onAnchor ? state : NONE, ps.tag === "paused" && onAnchor)
    }
  }

  player.subscribe(follow)
  player.onTransport((e) => {
    if (e.type === "play") commit(inspect(state, { type: "PLAY" }))
  })

  return {
    state: () => state,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    tapNote(note) {
      commit(note.N_Area ? inspect(state, { type: "NOTE", id: note.N_Id }) : inspect(state, { type: "ESC" }))
      player.send({ type: "TAP", to: note.N_At.round, pos: note.N_At.pos })
      follow()
    },
    tapStat(label) {
      commit(inspect(state, { type: "STAT", label }))
    },
    escape() {
      commit(inspect(state, { type: "ESC" }))
    },
    shownNote() {
      if (state.tag !== "note" || !landed) return null
      const area = notes.get(state.id)?.N_Area
      return area ? { id: state.id, area } : null
    },
  }
}

const inspectors = new WeakMap<Player, Inspector>()

// One inspector per player, shared by the lists, the stage's boxes and the Esc key.
export function inspectorOf(player: Player, manifest: ViewManifest): Inspector {
  let i = inspectors.get(player)
  if (!i) inspectors.set(player, (i = createInspector(player, manifest)))
  return i
}

export function useInspector(): Inspector {
  const { player, manifest } = useEditor()
  return inspectorOf(player, manifest)
}

export function useInspect(): Inspect {
  const inspector = useInspector()
  return useSyncExternalStore(inspector.subscribe, inspector.state, inspector.state)
}

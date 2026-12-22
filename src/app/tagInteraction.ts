import { useSyncExternalStore } from "react"
import type { Player } from "@/engine/player"
import { useEditor } from "./context"

// One semantic focus per editor/player, independent of chart visibility. The
// transient pointer/focus wins over a pinned chart selection. A source may
// clear only its own focus, so crossing the stage and panel cannot flash.
export type TagSource = "stage" | "figure" | "chart"
type TagFocus = { source: TagSource; id: string }
type Snapshot = { preview: TagFocus | null; pinned: TagFocus | null; hidden: ReadonlySet<string> }
const same = (a: TagFocus | null, b: TagFocus | null) => a?.id === b?.id && a?.source === b?.source
// A matching auxiliary RAM++ ID may share visual focus, never detection counts.
export const tagKey = (id: string) => id.replace(/^tag:/, "")
export const tagFocus = (state: Snapshot) => state.preview ?? state.pinned

export function createTagInteraction() {
  let state: Snapshot = { preview: null, pinned: null, hidden: new Set() }
  const listeners = new Set<() => void>()
  const publish = (next: Snapshot) => {
    if (same(next.preview, state.preview) && same(next.pinned, state.pinned) && next.hidden === state.hidden) return
    state = next
    for (const fn of listeners) fn()
  }
  const set = (key: "preview" | "pinned", source: TagSource, id: string | null) => {
    if (id === null && state[key]?.source !== source) return
    publish({ ...state, [key]: id === null ? null : { source, id: tagKey(id) } })
  }
  return {
    snapshot: () => state,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } },
    preview: (source: TagSource, id: string | null) => set("preview", source, id),
    pin: (source: TagSource, id: string | null) => set("pinned", source, id),
    clear(source: TagSource) {
      publish({ ...state, preview: state.preview?.source === source ? null : state.preview, pinned: state.pinned?.source === source ? null : state.pinned })
    },
    toggle(id: string) {
      const hidden = new Set(state.hidden)
      if (hidden.has(id)) hidden.delete(id)
      else hidden.add(id)
      const clearPin = hidden.has(id) && state.pinned?.source === "chart" && state.pinned.id === id
      publish({ ...state, hidden, pinned: clearPin ? null : state.pinned })
    },
    reset() { publish({ preview: null, pinned: null, hidden: new Set() }) },
  }
}
const interactions = new WeakMap<Player, ReturnType<typeof createTagInteraction>>()
export function tagInteractionOf(player: Player) {
  let controller = interactions.get(player)
  if (!controller) { controller = createTagInteraction(); interactions.set(player, controller) }
  return controller
}
export function useTagInteraction() {
  const { player } = useEditor()
  const controller = tagInteractionOf(player)
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot)
  return { controller, state, focus: tagFocus(state) }
}

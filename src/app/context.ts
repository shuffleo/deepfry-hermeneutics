import { createContext, useContext, useSyncExternalStore } from "react"
import type { Player, PlayerSnapshot } from "@/engine/player"
import type { Timeline } from "@/model/timeline"
import type { Registry, ViewManifest } from "@/model/types"
import type { Arrangement } from "./arrangement"

// `tag` is the model's M_Tag from the registry, which the screen prints at its top right.
export type EditorContext = { manifest: ViewManifest; timeline: Timeline; player: Player; arrangement: Arrangement; tag?: string; registry?: Registry }

export const Editor = createContext<EditorContext | null>(null)

// For parts collected from the seams, which render inside the editor only.
export function useEditor(): EditorContext {
  const editor = useContext(Editor)
  if (!editor) throw new Error("useEditor outside the editor")
  return editor
}

export function usePlayhead(): PlayerSnapshot {
  const { player } = useEditor()
  return useSyncExternalStore(player.subscribe, player.snapshot)
}

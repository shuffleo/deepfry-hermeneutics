import { createContext, useContext, useSyncExternalStore } from "react"
import type { Player, PlayerSnapshot } from "@/engine/player"
import type { Timeline } from "@/model/timeline"
import type { Registry, ViewManifest } from "@/model/types"
import type { Arrangement } from "./arrangement"

export type EditorContext = { manifest: ViewManifest; timeline: Timeline; player: Player; arrangement: Arrangement; registry?: Registry }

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

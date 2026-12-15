import { useEffect } from "react"
import { registerShortcut } from "@ui-sdk/react/shortcuts"
import { useEditor } from "../context"
import type { Keyed } from "../parts"
import { togglePlay } from "../transport/PlayToggle"

// TR1: Space plays and pauses. A page shortcut: it pauses while a modal is open, and a focused text field or a focused
// key keeps its own Space.
function PlayKeys() {
  const { player } = useEditor()
  useEffect(() => registerShortcut("space", () => togglePlay(player), { description: "Play or pause" }), [player])
  return null
}

export const part: Keyed = { order: 10, Component: PlayKeys }

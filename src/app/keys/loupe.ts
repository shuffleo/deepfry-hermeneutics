import { useEffect } from "react"
import { registerShortcut } from "@ui-sdk/react/shortcuts"
import { useEditor } from "../context"
import { loupeOf } from "../loupe"
import type { Keyed } from "../parts"

// LP9: L shows the loupe and moves focus to it, or hides it when it shows. Fine pointers only, like the loupe key.
function LoupeKeys() {
  const { player, manifest, arrangement } = useEditor()
  const fine = arrangement.pointer === "fine" && arrangement.layout === "split"
  useEffect(() => {
    if (!fine) return
    const loupe = loupeOf(player, manifest)
    return registerShortcut(
      "l",
      () => {
        loupe.send({ type: "TOGGLE" })
        if (loupe.state().tag === "shown") loupe.focusNext()
      },
      { description: "Show or hide the loupe" },
    )
  }, [player, manifest, fine])
  return null
}

export const part: Keyed = { order: 30, Component: LoupeKeys }

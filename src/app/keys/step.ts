import { useEffect } from "react"
import { registerShortcut } from "@ui-sdk/react/shortcuts"
import { transportHold } from "@/engine/shuttle"
import type { Dir } from "@/model/hold"
import { settingsStore } from "@/settings/store"
import { useEditor } from "../context"
import type { Keyed } from "../parts"

// Left and Right step a frame on release and shuttle while held. A shortcut only sees the keydowns the focused
// control left alone, so the timeline Slider, the page wheel and the inspector tabs keep their own arrows. Shortcuts
// see no keyup, so the release is listened for here, and a window that loses focus mid-hold lands the shuttle.
function StepKeys() {
  const { player } = useEditor()
  useEffect(() => {
    const hold = transportHold(player, settingsStore())
    let held: string | null = null
    const press = (dir: Dir) => (e: KeyboardEvent) => {
      if (held) return
      held = e.key
      hold.press(dir, "key")
    }
    const up = (e: KeyboardEvent) => {
      if (e.key !== held) return
      held = null
      hold.release()
    }
    const lost = () => {
      held = null
      hold.cancel()
    }
    const unregister = [
      registerShortcut("left", press(-1), { description: "Previous frame, or hold to shuttle back" }),
      registerShortcut("right", press(1), { description: "Next frame, or hold to shuttle forward" }),
    ]
    document.addEventListener("keyup", up)
    addEventListener("blur", lost)
    return () => {
      for (const off of unregister) off()
      document.removeEventListener("keyup", up)
      removeEventListener("blur", lost)
      hold.dispose()
    }
  }, [player])
  return null
}

export const part: Keyed = { order: 20, Component: StepKeys }

import { useEffect } from "react"
import { registerShortcut } from "@ui-sdk/react/shortcuts"
import { bbox, useBboxEnabled } from "../bbox"
import type { Keyed } from "../parts"

// ST1: B toggles BBOX, as the key does.
function BboxKeys() {
  const enabled = useBboxEnabled()
  useEffect(() => {
    if (enabled) return registerShortcut("b", () => bbox.toggle(), { description: "Show or hide the boxes" })
  }, [enabled])
  return null
}

export const part: Keyed = { order: 45, Component: BboxKeys }

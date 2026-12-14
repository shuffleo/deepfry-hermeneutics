import { useEffect } from "react"
import { registerShortcut } from "@ui-sdk/react/shortcuts"
import { useInspector } from "../inspector/inspect"
import type { Keyed } from "../parts"

// Esc clears the inspection: a note's loupe or a label's boxes. An open dialog or drawer keeps its own Esc.
function InspectKeys() {
  const inspector = useInspector()
  useEffect(() => registerShortcut("escape", () => inspector.escape(), { description: "Clear the inspection" }), [inspector])
  return null
}

export const part: Keyed = { order: 70, Component: InspectKeys }

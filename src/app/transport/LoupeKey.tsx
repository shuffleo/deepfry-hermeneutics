import { Toggle } from "@ui-sdk/react/toggle"
import { useEditor } from "../context"
import { Icon } from "../icons/Icon"
import type { TransportPart } from "./parts"

// LP9: fine pointers only. Disabled until the loupe exists.
function LoupeKey() {
  const { arrangement } = useEditor()
  if (arrangement.pointer !== "fine") return null
  return (
    <Toggle data-kit="toggle" aria-label="Loupe" disabled focusableWhenDisabled>
      <Icon name="zoom_in" />
    </Toggle>
  )
}

export const part: TransportPart = { slot: "end", order: 20, Component: LoupeKey }

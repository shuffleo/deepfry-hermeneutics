import { useState } from "react"
import { Toggle } from "@ui-sdk/react/toggle"
import { Icon } from "../icons/Icon"
import type { TransportPart } from "./parts"

// Holds its pressed state for now; there is no audio yet to mute.
function MuteKey() {
  const [muted, setMuted] = useState(false)
  return (
    <Toggle data-kit="toggle" aria-label="Mute" pressed={muted} onPressedChange={setMuted}>
      <Icon name={muted ? "volume_off" : "volume_up"} />
    </Toggle>
  )
}

export const part: TransportPart = { slot: "end", order: 10, Component: MuteKey }

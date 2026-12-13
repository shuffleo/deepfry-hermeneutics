import { Button } from "@ui-sdk/react/button"
import { Icon } from "../icons/Icon"
import type { TransportPart } from "./parts"

function PlayKey() {
  return (
    <Button data-kit="rocker-part" aria-label="Play" disabled focusableWhenDisabled>
      <Icon name="play_arrow" />
    </Button>
  )
}

export const part: TransportPart = { slot: "center", order: 20, Component: PlayKey }

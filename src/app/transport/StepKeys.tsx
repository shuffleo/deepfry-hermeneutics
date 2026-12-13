import { Button } from "@ui-sdk/react/button"
import { Icon } from "../icons/Icon"
import type { TransportPart } from "./parts"

function PreviousKey() {
  return (
    <Button data-kit="rocker-part" aria-label="Previous frame" disabled focusableWhenDisabled>
      <Icon name="skip_previous" />
    </Button>
  )
}

function NextKey() {
  return (
    <Button data-kit="rocker-part" aria-label="Next frame" disabled focusableWhenDisabled>
      <Icon name="skip_next" />
    </Button>
  )
}

export const parts: TransportPart[] = [
  { slot: "center", order: 10, Component: PreviousKey },
  { slot: "center", order: 30, Component: NextKey },
]

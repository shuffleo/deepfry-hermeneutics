import { Button } from "@/kit/ui/button"
import { useEditor } from "../context"
import { Icon } from "../icons/Icon"
import type { TransportPart } from "./parts"

// Disabled until the About dialog exists.
export function AboutKey() {
  return (
    <Button data-size="icon" aria-label="About" disabled focusableWhenDisabled>
      <Icon name="info" />
    </Button>
  )
}

// L6: the short layout has no top bar, so About ends the transport row.
function AboutInTransport() {
  return useEditor().arrangement.layout === "short" ? <AboutKey /> : null
}

export const part: TransportPart = { slot: "end", order: 80, Component: AboutInTransport }

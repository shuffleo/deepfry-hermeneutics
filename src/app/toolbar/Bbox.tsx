import { Toggle } from "@ui-sdk/react/toggle"
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { bbox, useBbox, useBboxEnabled } from "../bbox"
import type { ToolbarPart } from "./parts"

// ST1: records the explicit BBOX preference; automatic mobile Tags visibility does not latch the key. B is bound in keys/bbox.ts.
function BboxKey() {
  const enabled = useBboxEnabled()
  const on = useBbox()
  if (!enabled) return null
  return (
    <Tooltip shortcut="b">
      <TooltipTrigger render={<Toggle data-kit="toggle" data-part="key" pressed={on} onPressedChange={(next) => bbox.set(next)} />}>Bbox</TooltipTrigger>
      <TooltipContent data-kit="tooltip">
        Boxes <TooltipShortcut />
      </TooltipContent>
    </Tooltip>
  )
}

export const part: ToolbarPart = { slot: "end", order: 20, Component: BboxKey, bar: { side: "end", order: 10 } }

import { Toggle } from "@ui-sdk/react/toggle"
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { useEditor } from "../context"
import { useLoupeController, useLoupeState } from "../loupe"
import type { ToolbarPart } from "./parts"

// LP1: fine pointers only. Pressed while the loupe shows, the user's or a finding's; L is bound in keys/loupe.ts.
function LoupeKey() {
  const { arrangement } = useEditor()
  const controller = useLoupeController()
  const shown = useLoupeState(controller, (s) => s.tag === "shown")
  if (arrangement.pointer !== "fine") return null
  return (
    <Tooltip shortcut="l">
      <TooltipTrigger
        render={
          <Toggle
            ref={(el: HTMLButtonElement | null) => {
              controller.refs.key = el
            }}
            data-kit="toggle"
            data-part="key"
            pressed={shown}
            onPressedChange={() => controller.send({ type: "TOGGLE" })}
          />
        }
      >
        Loupe
      </TooltipTrigger>
      <TooltipContent data-kit="tooltip">
        Loupe <TooltipShortcut />
      </TooltipContent>
    </Tooltip>
  )
}

export const part: ToolbarPart = { slot: "end", order: 10, Component: LoupeKey, bar: { side: "start", order: 20 } }

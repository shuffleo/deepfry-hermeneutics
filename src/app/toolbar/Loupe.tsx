import { Toggle } from "@ui-sdk/react/toggle"
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { useLoupeController, useLoupeState } from "../loupe"
import type { ToolbarPart } from "./parts"

// LP1, ZM10: on desktops it shows the loupe that clicks and drags move; on phones and tablets, the fixed touch loupe
// (stage/TouchLoupe.tsx). Pressed while the loupe shows, the user's or a finding's; L is bound in keys/loupe.ts.
function LoupeKey() {
  const controller = useLoupeController()
  const shown = useLoupeState(controller, (s) => s.tag === "shown")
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

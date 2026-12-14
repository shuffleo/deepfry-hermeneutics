import { Toggle } from "@ui-sdk/react/toggle"
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { useEditor } from "../context"
import { Icon } from "../icons/Icon"
import { useLoupeController, useLoupeState } from "../loupe"
import type { TransportPart } from "./parts"

// LP1: fine pointers only. Pressed while the loupe shows, the user's or a note's; L is bound in keys/loupe.ts.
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
            aria-label="Loupe"
            pressed={shown}
            onPressedChange={() => controller.send({ type: "TOGGLE" })}
          />
        }
      >
        <Icon name="zoom_in" />
      </TooltipTrigger>
      <TooltipContent data-kit="tooltip">
        Loupe <TooltipShortcut />
      </TooltipContent>
    </Tooltip>
  )
}

export const part: TransportPart = { slot: "end", order: 20, Component: LoupeKey }

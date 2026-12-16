import { Toggle } from "@ui-sdk/react/toggle"
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { usePlaying } from "../play"
import type { ToolbarPart } from "./parts"

// TR1: Space plays and pauses (keys/play.ts); there is no play key unless play.touchKey adds this toggle, for a touch
// screen with no Space. Its name stays "Play" in both states, and aria-pressed says whether it is playing.
function PlayToggle() {
  return useSetting("play.touchKey") ? <PlayKey /> : null
}

export function PlayKey() {
  const { player } = useEditor()
  const playing = usePlaying(player)
  return (
    <Tooltip shortcut="space">
      <TooltipTrigger
        render={
          <Toggle data-kit="toggle" data-part="key" pressed={playing}
            onPressedChange={(next) => next ? player.send({ type: "PLAY" }, "frame-clicks") : player.send({ type: "PAUSE" })}
          />
        }
      >
        Play
      </TooltipTrigger>
      <TooltipContent data-kit="tooltip">
        {playing ? "Pause" : "Play"} <TooltipShortcut />
      </TooltipContent>
    </Tooltip>
  )
}

export const part: ToolbarPart = { slot: "end", order: 5, Component: PlayToggle, bar: { side: "start", order: 30 } }

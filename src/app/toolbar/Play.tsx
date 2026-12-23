import { Toggle } from "@ui-sdk/react/toggle"
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { togglePlay, usePlaying } from "../play"
import { Button } from "@/kit/ui/button"
import type { ToolbarPart } from "./parts"

// TR1: The dedicated transport key shares precisely the same action as
// Space, including pausing in place (the stop icon never rewinds).
function TransportKey() {
  const show = useSetting("play.touchKey")
  const { player } = useEditor()
  const playing = usePlaying(player)
  if (!show) return null
  const label = playing ? "Stop" : "Play"
  return (
    <Tooltip shortcut="space">
      <TooltipTrigger render={
        <Button tone="primary" data-part="transport-key" aria-label={label}
          aria-keyshortcuts="Space" aria-pressed={playing} onClick={() => togglePlay(player)} />
      }>
        <span aria-hidden="true" data-part="transport-symbol" data-playing={playing ? "" : undefined} />
      </TooltipTrigger>
      <TooltipContent data-kit="tooltip">
        {label} <TooltipShortcut />
      </TooltipContent>
    </Tooltip>
  )
}

// The separate timeline demos retain their original labelled PLAY toggle.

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

export const part: ToolbarPart = { slot: "start", order: 5, Component: TransportKey, bar: { side: "start", order: 5 } }

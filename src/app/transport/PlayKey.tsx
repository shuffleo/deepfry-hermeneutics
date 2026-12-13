import { useSyncExternalStore } from "react"
import { Toggle } from "@ui-sdk/react/toggle"
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip"
import type { Player } from "@/engine/player"
import { isRunning } from "@/model/player"
import { useEditor } from "../context"
import { Icon } from "../icons/Icon"
import type { TransportPart } from "./parts"

export function togglePlay(player: Player) {
  player.send({ type: isRunning(player.snapshot().state) ? "PAUSE" : "PLAY" })
}

// Reads only whether the player runs, so the key re-renders on play and pause rather than every frame.
function usePlaying(player: Player) {
  const read = () => isRunning(player.snapshot().state)
  return useSyncExternalStore(player.subscribe, read, read)
}

// The name stays "Play" in both states; aria-pressed says whether it is playing. Space is bound in keys/play.ts.
function PlayKey() {
  const { player } = useEditor()
  const playing = usePlaying(player)
  return (
    <Tooltip shortcut="space">
      <TooltipTrigger
        render={
          <Toggle
            data-kit="rocker-part"
            aria-label="Play"
            pressed={playing}
            onPressedChange={(next) => player.send({ type: next ? "PLAY" : "PAUSE" })}
          />
        }
      >
        <Icon name={playing ? "pause" : "play_arrow"} />
      </TooltipTrigger>
      <TooltipContent data-kit="tooltip">
        {playing ? "Pause" : "Play"} <TooltipShortcut />
      </TooltipContent>
    </Tooltip>
  )
}

export const part: TransportPart = { slot: "center", order: 20, Component: PlayKey }

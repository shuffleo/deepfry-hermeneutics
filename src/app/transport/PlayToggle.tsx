import { useSyncExternalStore } from "react"
import { Toggle } from "@ui-sdk/react/toggle"
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip"
import type { Player } from "@/engine/player"
import { isRunning } from "@/model/player"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import type { TransportPart } from "./parts"

export function togglePlay(player: Player) {
  player.send({ type: isRunning(player.snapshot().state) ? "PAUSE" : "PLAY" })
}

// Reads only whether the player runs, so the key re-renders on play and pause rather than every frame.
function usePlaying(player: Player) {
  const read = () => isRunning(player.snapshot().state)
  return useSyncExternalStore(player.subscribe, read, read)
}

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
          <Toggle data-kit="toggle" data-part="play-toggle" aria-label="Play" pressed={playing} onPressedChange={(next) => player.send({ type: next ? "PLAY" : "PAUSE" })} />
        }
      >
        PLAY
      </TooltipTrigger>
      <TooltipContent data-kit="tooltip">
        {playing ? "Pause" : "Play"} <TooltipShortcut />
      </TooltipContent>
    </Tooltip>
  )
}

export const part: TransportPart = { slot: "end", order: 10, Component: PlayToggle }

import { useSyncExternalStore } from "react"
import type { Player } from "@/engine/player"
import { isRunning } from "@/model/player"

export function togglePlay(player: Player) {
  player.send({ type: isRunning(player.snapshot().state) ? "PAUSE" : "PLAY" })
}

// Reads only whether the player runs, so a key re-renders on play and pause rather than every frame.
export function usePlaying(player: Player) {
  const read = () => isRunning(player.snapshot().state)
  return useSyncExternalStore(player.subscribe, read, read)
}

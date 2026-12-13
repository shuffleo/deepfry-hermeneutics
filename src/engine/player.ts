import type { PlayerEvent, PlayerState } from "@/model/player"
import type { Anchor, Ms } from "@/model/types"

export type PlayerSnapshot = { state: PlayerState; at: Ms }

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

// What callers send: the player stamps each event with its own clock.
export type PlayerInput = DistributiveOmit<PlayerEvent, "now">

// The audio seam: the audio module, the probe and the tests read this one stream.
export type TransportEvent = {
  type: "play" | "pause" | "seek" | "scrub-start" | "scrub-end" | "rate" | "ended"
  at: Ms
  anchor: Anchor
  rate: number
}

// The one object React reads the playhead from, through useSyncExternalStore.
export interface Player {
  mount(canvas: HTMLCanvasElement): () => void
  send(event: PlayerInput): void
  snapshot(): PlayerSnapshot
  subscribe(fn: () => void): () => void
  onTransport(fn: (e: TransportEvent) => void): () => void
}

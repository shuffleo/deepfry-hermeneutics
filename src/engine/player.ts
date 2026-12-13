import type { PlayerEvent, PlayerState } from "@/model/player"
import type { Anchor, Ms } from "@/model/types"

export type PlayerSnapshot = { state: PlayerState; at: Ms }
export type TransportEvent = { type: "play" | "pause" | "ended"; at: Anchor }

// The one object React reads the playhead from, through useSyncExternalStore.
export interface Player {
  mount(canvas: HTMLCanvasElement): () => void
  send(event: PlayerEvent): void
  snapshot(): PlayerSnapshot
  subscribe(fn: () => void): () => void
  onTransport(fn: (e: TransportEvent) => void): () => void
}

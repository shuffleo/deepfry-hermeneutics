import type { PlayerEvent, PlayerState } from "@/model/player"
import type { Skim } from "@/model/skim"
import type { Anchor, Ms } from "@/model/types"

// skim is there only while one shows or fades: the stage draws it, and the LCD reads its position.
export type PlayerSnapshot = { state: PlayerState; at: Ms; skim?: Exclude<Skim, { tag: "off" }> }

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

// The strip's hover skim. It never reaches PlayerState.
export type SkimInput = { type: "SKIM"; at: Ms } | { type: "SKIM_LEAVE" }

// What callers send: the player stamps each event with its own clock.
export type PlayerInput = DistributiveOmit<PlayerEvent, "now"> | SkimInput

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

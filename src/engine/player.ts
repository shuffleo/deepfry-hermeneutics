import type { Ease } from "@/model/ease"
import type { PlayerEvent, PlayerState } from "@/model/player"
import type { Skim, SkimConfig } from "@/model/skim"
import type { Timeline } from "@/model/timeline"
import type { Anchor, Ms } from "@/model/types"

// skim is there only while one shows or fades: the stage draws it, and the LCD reads its position.
export type PlayerSnapshot = { state: PlayerState; at: Ms; skim?: Exclude<Skim, { tag: "off" }>; frameClicks?: true }

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

// The demo strip's hover skim. It never reaches PlayerState.
export type SkimInput = { type: "SKIM"; at: Ms } | { type: "SKIM_LEAVE" }

// What callers send: the player stamps each event with its own clock.
export type PlayerInput = DistributiveOmit<PlayerEvent, "now"> | SkimInput

// What the transport did, as the probe and the tests read it.
export type TransportEvent = {
  type: "play" | "pause" | "seek" | "scrub-start" | "scrub-end" | "rate" | "ended"
  at: Ms
  anchor: Anchor
  rate: number
}

// How the demo timelines move the player (TL7): the fast scrub to a tapped frame, the settle after a drag or a wheel,
// and the skim with its entry and exit. The analyzer has none of it: a tap is a seek, and nothing skims.
export type ScrubMotion = {
  race: { baseMs: number; perFrameMs: number; maxMs: number; ease: Ease } | null
  settleMs: number
  resume: boolean
  skim: SkimConfig
  skimEnterMs: number
}

export type ScrubSource = { get(): Readonly<ScrubMotion>; subscribe(fn: () => void): () => void }

// The one object React reads the playhead from, through useSyncExternalStore.
export interface Player {
  mount(canvas: HTMLCanvasElement): () => void
  // A transient stage-sized raster for a source switch, not an analysis capture.
  freezePicture?(): HTMLCanvasElement | null
  hasStagePicture?(): boolean
  send(event: PlayerInput, feedback?: "frame-clicks"): void
  snapshot(): PlayerSnapshot
  // The view's frames at play.frameMs, rebuilt when it changes; subscribers hear of it with the playhead.
  timeline(): Timeline
  subscribe(fn: () => void): () => void
  onTransport(fn: (e: TransportEvent) => void): () => void
}

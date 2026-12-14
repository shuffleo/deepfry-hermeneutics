import type { View2D } from "@/model/geometry"
import type { PlayerState } from "@/model/player"
import type { Timeline } from "@/model/timeline"
import type { Ms } from "@/model/types"
import type { Share } from "./crossfade"
import type { PlayerInput, TransportEvent } from "./player"
import type { StageTier } from "./tier"

// still: a frame's own picture. blend: a crossfade between stills (MD1). thumb: the fast-motion fallback, drawn while
// the stage tier is not decoded, or while it crosses frames faster than scrub.thumbAboveFps.
export type FrameSource = "still" | "blend" | "thumb"

// One frame the stage presented: the timeline time asked for, the start of the frame it shows or is crossfading to,
// the stills mixed on screen with their weights (the target last), and when.
export type PresentedFrame = { requested: Ms; shown: Ms; source: FrameSource; layers: readonly Share[]; ts: number }

export type EngineMetrics = {
  decodedBytes: number
  // Display frames the clock skipped while running (DROP).
  dropped: number
  // Frames drawn from a lesser source than wanted: a thumb for a still.
  underruns: number
  // Frames with nothing to draw.
  blank: number
  contextLosses: number
}

export type StageInfo = { tier: StageTier; source: { width: number; height: number }; backing: { width: number; height: number } }

// What the overlay passes drew last. The lens names its source and, on a settled frame, when it was first drawn there
// and when the zoom tier first reached it (performance.now()). The hover cue's energy is its largest block offset.
export type OverlayInfo = {
  lens: {
    x: number
    y: number
    r: number
    zoom: number
    exp: number
    scale: number
    opacity: number
    source: "zoom" | "stage"
    settledAt: number | null
    zoomAt: number | null
  } | null
  hover: { on: boolean; energy: number; drawn: boolean }
  // The touch zoom the plane was drawn at (ZM1), and the tier it sampled: the zoom tier once the scale needs it and it
  // has arrived for the frame on screen (MD5), with when it first did.
  view: View2D & { source: "zoom" | "stage"; zoomAt: number | null }
}

// Pixels as RGBA rows from the top, at the source's own size.
export type Capture = { width: number; height: number; data: number[] }

// What the device probe and the browser specs read. It exposes nothing the transport can't already do.
export interface EngineProbe {
  // The playhead as of the clock's last tick or event, with that tick's time.
  position(): { at: Ms; now: number; tag: PlayerState["tag"] }
  // The view's frames at play.frameMs.
  timeline(): Timeline
  send(e: PlayerInput): void
  presented(): readonly PresentedFrame[]
  // Every transport event, with the clock time it happened at.
  transport(): readonly (TransportEvent & { ts: number })[]
  metrics(): EngineMetrics
  stage(): StageInfo | null
  // The base pass drawn at the source's size into an offscreen target; `rows` keeps only that many from the bottom.
  capture(rows?: number): Capture | null
  overlays(): OverlayInfo
  // Clears the presented frames, the transport log and the counters, to measure from now.
  reset(): void
}

declare global {
  interface Window {
    __hkEngine?: EngineProbe
  }
}

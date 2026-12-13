import type { Ms } from "@/model/types"

// The part of <video> a source drives, so the sources run against a fake in unit tests.
export interface VideoLike extends EventTarget {
  src: string
  currentTime: number
  muted: boolean
  playsInline: boolean
  preload: string
  readonly paused: boolean
  readonly readyState: number
  readonly seeking: boolean
  play(): Promise<void>
  pause(): void
  removeAttribute(name: string): void
  load(): void
  requestVideoFrameCallback?(fn: (now: number, meta: { mediaTime: number }) => void): number
  cancelVideoFrameCallback?(handle: number): void
}

// What a source has on screen for t: the element, the transition it plays (0 leaves frame 1), and the clip time of
// its frame in seconds.
export type VideoFrameRef<V extends VideoLike = VideoLike> = { el: V; transition: number; time: number }

// Draws video frames for the stage. A strategy fills it; pr-07 compares strategies behind this interface.
export interface VideoSource<V extends VideoLike = VideoLike> {
  // Starts loading a transition's clip ahead of the playhead.
  prepare(transition: number): void
  // The frame for timeline time t, or null when the source has nothing within one video frame of it yet.
  frameAt(t: Ms): VideoFrameRef<V> | null
  // Called in the same task as the user's press, so play() still counts as a gesture.
  setPlaying(playing: boolean, t: Ms): void
  // Bytes of decoded frames held, at NV12's 1.5 bytes per pixel.
  decodedBytes(): number
  release(): void
}

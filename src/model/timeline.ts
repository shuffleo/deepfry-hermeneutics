import { formatAnchor } from "./anchor.ts"
import { ms, round, type Anchor, type Ms, type Round } from "./types.ts"

export type Timeline = {
  // starts[i] is when the playhead reaches frame i + 1; the last entry is the end.
  starts: readonly Ms[]
  total: Ms
}

// A playhead this close to a frame counts as on it when stepping; the specs time the playhead to it as well.
export const FRAME_TOLERANCE_MS = 1000 / 24

// TR7: Leo's floor for how long a frame holds during playback.
export const MIN_FRAME_MS = 500

// The view's frames, each holding for frameMs, never below MIN_FRAME_MS. Frame r sits at (r - 1) × frameMs, so
// anchors, which count frames, land on the same picture whatever the timing.
export function buildTimeline(rounds: number, frameMs: number): Timeline {
  if (!Number.isInteger(rounds) || rounds < 1) throw new Error(`a timeline needs a whole number of frames, got ${rounds}`)
  const each = Math.max(MIN_FRAME_MS, frameMs)
  const starts = Array.from({ length: rounds }, (_, i) => ms(i * each))
  return { starts, total: starts[rounds - 1]! }
}

export function rounds(tl: Timeline): number {
  return tl.starts.length
}

export function startOf(tl: Timeline, r: number): Ms {
  return tl.starts[clampRound(tl, r) - 1]!
}

export function msOf(tl: Timeline, a: Anchor): Ms {
  const start = startOf(tl, a.round)
  if (a.pos === 0 || a.round >= rounds(tl)) return start
  return ms(start + a.pos * (tl.starts[a.round]! - start))
}

export function anchorAt(tl: Timeline, t: Ms): Anchor {
  const i = indexAt(tl, t)
  const start = tl.starts[i]!
  if (i === rounds(tl) - 1) return { round: round(i + 1), pos: 0 }
  const pos = (t - start) / (tl.starts[i + 1]! - start)
  return { round: round(i + 1), pos: pos <= 0 ? 0 : pos }
}

export function nextFrame(tl: Timeline, t: Ms, tolMs = FRAME_TOLERANCE_MS): Round {
  const i = tl.starts.findIndex((s) => s > t + tolMs)
  return round(i === -1 ? rounds(tl) : i + 1)
}

export function prevFrame(tl: Timeline, t: Ms, tolMs = FRAME_TOLERANCE_MS): Round {
  for (let i = rounds(tl) - 1; i >= 0; i--) if (tl.starts[i]! < t - tolMs) return round(i + 1)
  return round(1)
}

export function nearestFrame(tl: Timeline, t: Ms): Round {
  const i = indexAt(tl, t)
  if (i === rounds(tl) - 1) return round(i + 1)
  const before = t - tl.starts[i]!
  const after = tl.starts[i + 1]! - t
  return round(after <= before ? i + 2 : i + 1)
}

export function formatTime(t: Ms): string {
  const tenths = Math.floor(Math.max(0, t) / 100 + 1e-9)
  const minutes = Math.floor(tenths / 600)
  const seconds = (tenths % 600) / 10
  return `${minutes}:${seconds.toFixed(1).padStart(4, "0")}`
}

export function timecode(tl: Timeline, t: Ms): string {
  return `${formatAnchor(anchorAt(tl, t))} · ${formatTime(t)}`
}

// The timeline Slider's value text.
export function frameText(tl: Timeline, t: Ms): string {
  return `Frame ${anchorAt(tl, t).round} of ${rounds(tl)}, ${formatTime(t)}`
}

export function frameNumber(tl: Timeline, t: Ms): string {
  return String(anchorAt(tl, t).round).padStart(rounds(tl) > 99 ? 3 : 2, "0")
}

// The demo timelines' fast scrub to a tapped frame. The analyzer's taps are seeks.
export type ScrubTiming = { tapBaseMs: number; tapPerFrameMs: number; tapMaxMs: number }

export function scrubDuration(cfg: ScrubTiming, from: number, to: number): Ms {
  return ms(Math.min(cfg.tapMaxMs, cfg.tapBaseMs + cfg.tapPerFrameMs * Math.abs(to - from)))
}

function clampRound(tl: Timeline, r: number) {
  return Math.min(rounds(tl), Math.max(1, Math.floor(r)))
}

function indexAt(tl: Timeline, t: Ms) {
  if (t <= 0) return 0
  let lo = 0
  let hi = rounds(tl) - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (tl.starts[mid]! <= t) lo = mid
    else hi = mid - 1
  }
  return lo
}

import { axisOf } from "./anchor.ts"
import { cubicBezier, type Ease } from "./ease.ts"
import type { Dir } from "./hold.ts"
import { anchorAt, msOf, nearestFrame, nextFrame, prevFrame, scrubDuration, startOf, type Timeline } from "./timeline.ts"
import { ms, type Ms, type Round } from "./types.ts"
import { unreachable } from "./unreachable.ts"

export type PlayerState =
  | { tag: "loading" }
  | { tag: "paused"; at: Ms }
  | { tag: "playing"; from: Ms; startedAt: number }
  | { tag: "scrubbing"; at: Ms; via: "drag" | "wheel" | "reel"; resume: boolean }
  | { tag: "settling"; from: Ms; to: Ms; startedAt: number; durationMs: number; resume: boolean }
  // since and last let a tick integrate the rate ramp exactly.
  | { tag: "shuttling"; at: Ms; dir: Dir; rate: number; resume: boolean; since: number; last: number }
  | { tag: "ended" }

export type PlayerEvent =
  | { type: "READY" }
  // at plays from a position instead of the playhead, as Space does from the skimmer.
  | { type: "PLAY"; at?: Ms; now: number }
  | { type: "PAUSE"; now: number }
  | { type: "TICK"; now: number }
  // pos lands between frames, as a note stamped R07+0.50 asks.
  | { type: "TAP"; to: Round; pos?: number; now: number }
  // A click while skimming: the playhead takes the skim position and settles on the nearest frame.
  | { type: "SEEK"; at: Ms; now: number }
  | { type: "SCRUB_START"; via: "drag" | "wheel" | "reel"; now: number }
  | { type: "SCRUB_MOVE"; at: Ms }
  | { type: "SCRUB_END"; now: number }
  | { type: "STEP"; dir: Dir; now: number }
  | { type: "SHUTTLE_START"; dir: Dir; now: number }
  | { type: "SHUTTLE_END"; now: number }

export type PlayerConfig = {
  // seek: a tap lands on its frame at once and the stage crossfades to it, as the analyzer's page wheel and findings
  // ask. race: the demo timelines' fast scrub through the frames between, timed by tapBaseMs to tapMaxMs.
  tap: "seek" | "race"
  tapBaseMs: number
  tapPerFrameMs: number
  tapMaxMs: number
  tapEase: Ease
  settleMs: number
  resume: boolean
  loop: boolean
  minRate: number
  maxRate: number
  rampMs: number
  release: "next" | "nearest"
  // prefers-reduced-motion: a racing tap cuts to its frame instead.
  reducedMotion: boolean
}

export type PlayerContext = { tl: Timeline; cfg: PlayerConfig }

export function isRunning(s: PlayerState): boolean {
  switch (s.tag) {
    case "playing":
      return true
    case "scrubbing":
    case "settling":
    case "shuttling":
      return s.resume
    case "loading":
    case "paused":
    case "ended":
      return false
    default:
      return unreachable(s)
  }
}

export function positionOf(s: PlayerState, now: number, { tl, cfg }: PlayerContext): Ms {
  switch (s.tag) {
    case "loading":
      return ms(0)
    case "paused":
    case "scrubbing":
      return s.at
    case "playing":
      return clamp(tl, s.from + (now - s.startedAt))
    case "settling": {
      const p = s.durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - s.startedAt) / s.durationMs))
      return ms(s.from + (s.to - s.from) * cubicBezier(cfg.tapEase)(p))
    }
    case "shuttling":
      return clamp(tl, s.at + s.dir * (travelled(cfg, now - s.since) - travelled(cfg, s.last - s.since)))
    case "ended":
      return tl.total
    default:
      return unreachable(s)
  }
}

export function player(s: PlayerState, e: PlayerEvent, ctx: PlayerContext): PlayerState {
  const { tl, cfg } = ctx
  if (s.tag === "loading") return e.type === "READY" ? { tag: "paused", at: ms(0) } : s

  switch (e.type) {
    case "READY":
      return s
    case "PLAY":
      if (e.at !== undefined) return { tag: "playing", from: e.at >= tl.total ? ms(0) : clamp(tl, e.at), startedAt: e.now }
      switch (s.tag) {
        case "paused":
          return { tag: "playing", from: s.at >= tl.total ? ms(0) : s.at, startedAt: e.now }
        case "ended":
          return { tag: "playing", from: ms(0), startedAt: e.now }
        case "scrubbing":
        case "settling":
        case "shuttling":
          return { ...s, resume: true }
        case "playing":
          return s
        default:
          return unreachable(s)
      }
    case "PAUSE":
      switch (s.tag) {
        case "playing":
          return { tag: "paused", at: positionOf(s, e.now, ctx) }
        case "scrubbing":
        case "settling":
        case "shuttling":
          return { ...s, resume: false }
        case "paused":
        case "ended":
          return s
        default:
          return unreachable(s)
      }
    case "TICK":
      return tick(s, e.now, ctx)
    case "TAP": {
      const to = { round: e.to, pos: e.pos ?? 0 }
      const at = msOf(tl, to)
      if (cfg.tap === "seek" || cfg.reducedMotion) return land(at, resumes(s, cfg) && at < tl.total, e.now)
      return settle(s, e.now, at, scrubDuration(cfg, axisAt(tl, positionOf(s, e.now, ctx)), axisOf(to)), ctx)
    }
    case "SEEK": {
      const at = clamp(tl, e.at)
      return settle({ tag: "paused", at }, e.now, startOf(tl, nearestFrame(tl, at)), cfg.settleMs, ctx, resumes(s, cfg))
    }
    case "SCRUB_START":
      return { tag: "scrubbing", at: positionOf(s, e.now, ctx), via: e.via, resume: resumes(s, cfg) }
    case "SCRUB_MOVE":
      return s.tag === "scrubbing" ? { ...s, at: clamp(tl, e.at) } : s
    case "SCRUB_END":
      if (s.tag !== "scrubbing") return s
      return settle(s, e.now, startOf(tl, nearestFrame(tl, s.at)), cfg.settleMs, ctx)
    case "STEP": {
      const at = s.tag === "settling" ? s.to : positionOf(s, e.now, ctx)
      const to = startOf(tl, e.dir > 0 ? nextFrame(tl, at) : prevFrame(tl, at))
      return land(to, resumes(s, cfg) && to < tl.total, e.now)
    }
    case "SHUTTLE_START":
      return {
        tag: "shuttling",
        at: positionOf(s, e.now, ctx),
        dir: e.dir,
        rate: cfg.minRate,
        resume: resumes(s, cfg),
        since: e.now,
        last: e.now,
      }
    // TR4: a shuttle lands on a frame at once, and the stage crossfades to it.
    case "SHUTTLE_END": {
      if (s.tag !== "shuttling") return s
      const at = positionOf(s, e.now, ctx)
      const to = startOf(tl, cfg.release === "nearest" ? nearestFrame(tl, at) : s.dir > 0 ? nextFrame(tl, at) : prevFrame(tl, at))
      return land(to, s.resume && to < tl.total, e.now)
    }
    default:
      return unreachable(e)
  }
}

// play.frameMs changed under the player: every position moves to the same anchor on the new timeline, so the picture
// on screen stays put, and playback carries on from there at the new pace.
export function retime(s: PlayerState, now: number, from: PlayerContext, tl: Timeline): PlayerState {
  const map = (t: Ms) => msOf(tl, anchorAt(from.tl, t))
  switch (s.tag) {
    case "loading":
    case "ended":
      return s
    case "paused":
    case "scrubbing":
      return { ...s, at: map(s.at) }
    case "playing":
      return { tag: "playing", from: map(positionOf(s, now, from)), startedAt: now }
    case "settling":
      return { ...s, from: map(s.from), to: map(s.to) }
    case "shuttling":
      return { ...s, at: map(positionOf(s, now, from)), last: now }
    default:
      return unreachable(s)
  }
}

function tick(s: Exclude<PlayerState, { tag: "loading" }>, now: number, ctx: PlayerContext): PlayerState {
  const { tl, cfg } = ctx
  switch (s.tag) {
    case "playing":
      if (s.from + (now - s.startedAt) < tl.total) return s
      return cfg.loop ? { tag: "playing", from: ms(0), startedAt: now } : { tag: "ended" }
    case "settling":
      if (now - s.startedAt < s.durationMs) return s
      return land(s.to, s.resume && s.to < tl.total, now)
    case "shuttling":
      return { ...s, at: positionOf(s, now, ctx), last: now, rate: rateAt(cfg, now - s.since) }
    case "paused":
    case "scrubbing":
    case "ended":
      return s
    default:
      return unreachable(s)
  }
}

// A settle that starts on its target has nowhere to go, so it lands at once.
function settle(s: PlayerState, now: number, to: Ms, durationMs: number, ctx: PlayerContext, resume = resumes(s, ctx.cfg)): PlayerState {
  const from = positionOf(s, now, ctx)
  if (from === to) return land(to, resume && to < ctx.tl.total, now)
  return { tag: "settling", from, to, startedAt: now, durationMs, resume }
}

function land(at: Ms, play: boolean, now: number): PlayerState {
  return play ? { tag: "playing", from: at, startedAt: now } : { tag: "paused", at }
}

function resumes(s: PlayerState, cfg: PlayerConfig) {
  return cfg.resume && isRunning(s)
}

function axisAt(tl: Timeline, t: Ms) {
  return axisOf(anchorAt(tl, t))
}

function clamp(tl: Timeline, t: number): Ms {
  return ms(Math.min(tl.total, Math.max(0, t)))
}

function rateAt(cfg: PlayerConfig, u: number) {
  if (cfg.rampMs <= 0) return cfg.maxRate
  return cfg.minRate + (cfg.maxRate - cfg.minRate) * Math.min(1, Math.max(0, u / cfg.rampMs))
}

// Media milliseconds covered u ms after the shuttle started, with the rate ramping linearly over rampMs.
function travelled(cfg: PlayerConfig, u: number) {
  if (cfg.rampMs <= 0) return cfg.maxRate * u
  const k = (cfg.maxRate - cfg.minRate) / cfg.rampMs
  if (u <= cfg.rampMs) return cfg.minRate * u + (k * u * u) / 2
  return cfg.minRate * cfg.rampMs + (k * cfg.rampMs * cfg.rampMs) / 2 + cfg.maxRate * (u - cfg.rampMs)
}
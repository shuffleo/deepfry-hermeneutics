import { anchorOfAxis, axisOf } from "@/model/anchor"
import { cubicBezier, type Ease } from "@/model/ease"
import type { SkimConfig } from "@/model/skim"
import { anchorAt, msOf, nearestFrame, rounds, type Timeline } from "@/model/timeline"
import { ms, round, type Ms, type Round } from "@/model/types"
import { unreachable } from "@/model/unreachable"
import type { SettingsStore } from "@/settings/store"
import type { Player, PlayerSnapshot } from "./player"

// What the timeline's inputs do to the player. The strip presses, drags, wheels and skims; the reel's scroll belongs
// to the player, which writes it each frame, or to the user from a touch or a wheel until the scroll goes idle.
export type Scrub = {
  hover(at: Ms): void
  leave(): void
  press(at: Ms): void
  drag(at: Ms): void
  release(): void
  wheel(frames: number): void
  // held: a finger is down, so the idle timer waits for letGo().
  grab(held: boolean): void
  scrolled(at: Ms): void
  letGo(): void
  owned(): boolean
  tap(to: Round): void
  dispose(): void
}

export function createScrub(player: Player, tl: Timeline, settings: SettingsStore): Scrub {
  let pressed: { dragging: boolean } | null = null
  let reelOwner: "player" | "user" = "player"
  let held = false
  let idle: ReturnType<typeof setTimeout> | undefined

  const scrubbing = (via: "drag" | "wheel" | "reel") => {
    const s = player.snapshot().state
    return s.tag === "scrubbing" && s.via === via
  }
  const start = (via: "drag" | "wheel" | "reel") => {
    if (!scrubbing(via)) player.send({ type: "SCRUB_START", via })
  }
  const clearIdle = () => {
    clearTimeout(idle)
    idle = undefined
  }
  const armIdle = (end: () => void) => {
    clearIdle()
    idle = setTimeout(end, settings.get()["scrub.idleMs"])
  }
  const end = (via: "wheel" | "reel") => () => {
    idle = undefined
    if (via === "reel") reelOwner = "player"
    if (scrubbing(via)) player.send({ type: "SCRUB_END" })
  }
  const endWheel = end("wheel")
  const endReel = end("reel")

  return {
    hover: (at) => player.send({ type: "SKIM", at }),
    leave: () => player.send({ type: "SKIM_LEAVE" }),
    press(at) {
      pressed = { dragging: false }
      if (player.snapshot().skim?.tag === "on") player.send({ type: "SEEK", at })
      else player.send({ type: "TAP", to: nearestFrame(tl, at) })
    },
    drag(at) {
      if (!pressed) return
      if (!pressed.dragging) {
        pressed.dragging = true
        start("drag")
      }
      player.send({ type: "SCRUB_MOVE", at })
    },
    release() {
      if (pressed?.dragging && scrubbing("drag")) player.send({ type: "SCRUB_END" })
      pressed = null
    },
    wheel(frames) {
      start("wheel")
      const axis = axisOf(anchorAt(tl, player.snapshot().at)) + frames
      player.send({ type: "SCRUB_MOVE", at: atAxis(tl, axis) })
      armIdle(endWheel)
    },
    grab(hold) {
      held = hold
      reelOwner = "user"
      start("reel")
      if (hold) clearIdle()
      else armIdle(endReel)
    },
    scrolled(at) {
      if (reelOwner !== "user") return
      start("reel")
      player.send({ type: "SCRUB_MOVE", at })
      if (!held) armIdle(endReel)
    },
    letGo() {
      held = false
      if (reelOwner === "user") armIdle(endReel)
    },
    owned: () => reelOwner === "user",
    tap(to) {
      clearIdle()
      reelOwner = "player"
      held = false
      player.send({ type: "TAP", to })
    },
    dispose: clearIdle,
  }
}

// A timeline position from the frame axis, clamped to the first and last frames.
export function atAxis(tl: Timeline, axis: number): Ms {
  return msOf(tl, anchorOfAxis(Math.min(rounds(tl) - 1, Math.max(0, axis))))
}

// The strip's track runs from the first tile's centre to the last's, so its ends are frames 1 and V_Rounds.
export function axisAtX(x: number, track: { left: number; width: number }, frames: number): number {
  const f = track.width > 0 ? (x - track.left) / track.width : 0
  return Math.min(1, Math.max(0, f)) * (frames - 1)
}

const LINE_PX = 16

export function wheelFrames(e: { deltaX: number; deltaY: number; deltaMode: number }, pxPerFrame: number, pagePx: number): number {
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  const px = e.deltaMode === 1 ? d * LINE_PX : e.deltaMode === 2 ? d * pagePx : d
  return px / pxPerFrame
}

const LARGE_STEP = 10

// The frame a Slider key fast-scrubs to, counted from where the playhead is heading.
export function keyTarget(key: string, shift: boolean, from: Round, frames: number): Round | null {
  const clamp = (r: number) => round(Math.min(frames, Math.max(1, r)))
  switch (key) {
    case "Home":
      return round(1)
    case "End":
      return round(frames)
    case "PageUp":
      return clamp(from + LARGE_STEP)
    case "PageDown":
      return clamp(from - LARGE_STEP)
    case "ArrowRight":
    case "ArrowUp":
      return clamp(from + (shift ? LARGE_STEP : 1))
    case "ArrowLeft":
    case "ArrowDown":
      return clamp(from - (shift ? LARGE_STEP : 1))
    default:
      return null
  }
}

export function destination(tl: Timeline, snap: PlayerSnapshot): Round {
  return nearestFrame(tl, snap.state.tag === "settling" ? snap.state.to : snap.at)
}

export type LeaveStyle = { leave: SkimConfig["leave"]; leaveMs: number; ease: Ease }

// The position the stage draws: the skim while one shows, the way back to the playhead when skim.leave is scrub,
// and otherwise the playhead.
export function shownAt(snap: PlayerSnapshot, style: LeaveStyle, now: number): Ms {
  const skim = snap.skim
  if (!skim) return snap.at
  switch (skim.tag) {
    case "on":
      return skim.at
    case "leaving": {
      if (style.leave !== "scrub" || style.leaveMs <= 0) return snap.at
      const p = Math.min(1, Math.max(0, (now - skim.startedAt) / style.leaveMs))
      return ms(skim.from + (snap.at - skim.from) * cubicBezier(style.ease)(p))
    }
    default:
      return unreachable(skim)
  }
}

const SPEED_WINDOW_MS = 100

// Frames per second the shown position crosses, over the last 100 ms (TL15).
export function createSpeed(): (now: number, axis: number) => number {
  const samples: { now: number; axis: number }[] = []
  return (now, axis) => {
    samples.push({ now, axis })
    while (samples[0]!.now < now - SPEED_WINDOW_MS) samples.shift()
    const first = samples[0]!
    return now > first.now ? (Math.abs(axis - first.axis) / (now - first.now)) * 1000 : 0
  }
}

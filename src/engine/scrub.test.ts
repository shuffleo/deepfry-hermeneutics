import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { hkManifest } from "@/model/fixtures"
import { buildTimeline } from "@/model/timeline"
import { ms, round } from "@/model/types"
import type { Settings } from "@/settings/registry"
import { createSettingsStore } from "@/settings/store"
import type { Clock } from "./clock"
import { createPlayer } from "./engine"
import { axisAtX, createScrub, createSpeed, destination, keyTarget, shownAt, wheelFrames } from "./scrub"

const tl = buildTimeline(hkManifest.transitions)

// The player's clock and the idle timers move together, a display frame at a time.
function setup(patch: Partial<Settings> = {}) {
  let t = 0
  let queued: ((now: number) => void)[] = []
  const clock: Clock = {
    now: () => t,
    frame(fn) {
      queued.push(fn)
      return () => (queued = queued.filter((f) => f !== fn))
    },
  }
  const settings = createSettingsStore({ devmode: false })
  settings.setMany(patch)
  const player = createPlayer(hkManifest, { clock, settings, reducedMotion: () => false })
  const scrub = createScrub(player, tl, settings)
  const advance = (ms: number) => {
    const end = t + ms
    while (t < end) {
      const step = Math.min(end - t, 16)
      t += step
      vi.advanceTimersByTime(step)
      const run = queued
      queued = []
      for (const fn of run) fn(t)
    }
  }
  const state = () => player.snapshot().state
  return { player, scrub, settings, advance, state, s: settings.get() }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe("the strip", () => {
  it("fast-scrubs to the frame under the pointer on a press with skim off", () => {
    const { scrub, state } = setup({ "skim.enabled": false })
    scrub.hover(ms(10_400))
    scrub.press(ms(10_400))
    expect(state()).toMatchObject({ tag: "settling", from: 0, to: 9000 })
  })

  it("commits the skim position on a press while skimming", () => {
    const { scrub, state, player } = setup()
    scrub.hover(ms(10_400))
    scrub.press(ms(10_400))
    expect(state()).toMatchObject({ tag: "settling", from: 10_400, to: 9000 })
    expect(player.snapshot().skim).toBeUndefined()
  })

  it("scrubs live on a drag and settles on the nearest frame at release", () => {
    const { scrub, state, advance, s } = setup()
    scrub.press(ms(3000))
    scrub.drag(ms(10_000))
    expect(state()).toEqual({ tag: "scrubbing", at: 10_000, via: "drag", resume: false })
    scrub.drag(ms(20_400))
    expect(state()).toMatchObject({ tag: "scrubbing", at: 20_400 })
    scrub.release()
    expect(state()).toMatchObject({ tag: "settling", from: 20_400, to: 21_000, durationMs: s["scrub.settleMs"] })
    advance(s["scrub.settleMs"])
    expect(state()).toEqual({ tag: "paused", at: 21_000 })
  })

  it("ignores a drag with no press, and a release with no drag leaves the press's fast scrub alone", () => {
    const { scrub, state } = setup({ "skim.enabled": false })
    scrub.drag(ms(10_000))
    expect(state()).toEqual({ tag: "paused", at: 0 })
    scrub.press(ms(30_000))
    scrub.release()
    expect(state()).toMatchObject({ tag: "settling", to: 30_000 })
  })

  it("scrubs live on the wheel from the playhead and settles once the wheel is idle for scrub.idleMs", () => {
    const { scrub, state, advance, s } = setup()
    scrub.tap(round(4))
    advance(1000)
    scrub.wheel(1.5)
    expect(state()).toEqual({ tag: "scrubbing", at: 13_500, via: "wheel", resume: false })
    scrub.wheel(0.25)
    expect(state()).toMatchObject({ tag: "scrubbing", at: 14_250 })
    advance(s["scrub.idleMs"] - 1)
    expect(state().tag).toBe("scrubbing")
    advance(1)
    expect(state()).toMatchObject({ tag: "settling", from: 14_250, to: 15_000 })
  })

  it("keeps the wheel inside the timeline", () => {
    const { scrub, state } = setup()
    scrub.wheel(-3)
    expect(state()).toMatchObject({ tag: "scrubbing", at: 0 })
    scrub.wheel(500)
    expect(state()).toMatchObject({ tag: "scrubbing", at: tl.total })
  })
})

describe("the reel", () => {
  it("belongs to the user from a touch until the scroll is idle after the finger lifts, then to the player", () => {
    const { scrub, state, advance, s } = setup()
    expect(scrub.owned()).toBe(false)
    scrub.grab(true)
    expect(scrub.owned()).toBe(true)
    expect(state()).toMatchObject({ tag: "scrubbing", via: "reel" })
    scrub.scrolled(ms(12_000))
    advance(1000)
    expect(state()).toMatchObject({ tag: "scrubbing", at: 12_000 })
    scrub.letGo()
    advance(s["scrub.idleMs"] - 1)
    expect(scrub.owned()).toBe(true)
    advance(1)
    expect(scrub.owned()).toBe(false)
    expect(state()).toEqual({ tag: "paused", at: 12_000 })
  })

  it("stays the user's while momentum scrolls after the lift", () => {
    const { scrub, state, advance, s } = setup()
    scrub.grab(true)
    scrub.letGo()
    for (let i = 1; i <= 10; i++) {
      advance(s["scrub.idleMs"] / 2)
      scrub.scrolled(ms(i * 1000))
    }
    expect(scrub.owned()).toBe(true)
    advance(s["scrub.idleMs"])
    expect(scrub.owned()).toBe(false)
    expect(state()).toMatchObject({ tag: "settling", from: 10_000, to: 9000 })
  })

  it("takes over from playback on a touch, and playback resumes after the settle", () => {
    const { scrub, player, state, advance, s } = setup()
    player.send({ type: "PLAY" })
    advance(1000)
    scrub.grab(true)
    advance(500)
    expect(state()).toMatchObject({ tag: "scrubbing", at: 1000, resume: true })
    scrub.scrolled(ms(6000))
    scrub.letGo()
    advance(s["scrub.idleMs"])
    expect(state()).toMatchObject({ tag: "playing", from: 6000 })
  })

  it("hands the scroll back to the player at once when a tile is tapped", () => {
    const { scrub, state } = setup()
    scrub.grab(true)
    scrub.letGo()
    scrub.tap(round(10))
    expect(scrub.owned()).toBe(false)
    expect(state()).toMatchObject({ tag: "settling", to: 27_000 })
  })

  it("treats a wheel on the reel as a touch that has already lifted", () => {
    const { scrub, state, advance, s } = setup()
    scrub.grab(false)
    scrub.scrolled(ms(3000))
    advance(s["scrub.idleMs"])
    expect(scrub.owned()).toBe(false)
    expect(state()).toEqual({ tag: "paused", at: 3000 })
  })

  it("ignores scrolls the player wrote", () => {
    const { scrub, state } = setup()
    scrub.scrolled(ms(3000))
    expect(state()).toEqual({ tag: "paused", at: 0 })
  })
})

describe("what the stage shows", () => {
  const paused = { tag: "paused", at: ms(9000) } as const
  const leave = { leave: "fade", leaveMs: 120, ease: [0, 0, 1, 1] } as const

  it("shows the skim over the playhead, and the playhead once the skim fades or cuts", () => {
    expect(shownAt({ state: paused, at: ms(9000), skim: { tag: "on", at: ms(30_000) } }, leave, 0)).toBe(30_000)
    expect(shownAt({ state: paused, at: ms(9000), skim: { tag: "leaving", from: ms(30_000), startedAt: 0 } }, leave, 60)).toBe(9000)
    expect(shownAt({ state: paused, at: ms(9000) }, leave, 0)).toBe(9000)
  })

  it("scrubs back from the skim to the playhead over skim.leaveMs when skim.leave is scrub", () => {
    const snap = { state: paused, at: ms(9000), skim: { tag: "leaving", from: ms(30_000), startedAt: 100 } } as const
    const scrub = { ...leave, leave: "scrub" } as const
    expect(shownAt(snap, scrub, 100)).toBe(30_000)
    expect(shownAt(snap, scrub, 160)).toBe(19_500)
    expect(shownAt(snap, scrub, 220)).toBe(9000)
  })

  it("measures how fast the shown position crosses frames over the last 100 ms", () => {
    const speed = createSpeed()
    expect(speed(0, 0)).toBe(0)
    expect(speed(50, 1)).toBe(20)
    expect(speed(100, 2)).toBe(20)
    expect(speed(150, 2)).toBe(10)
    expect(speed(400, 2)).toBe(0)
  })
})

describe("the input mapping", () => {
  it("reads the strip's track from the first tile's centre to the last's", () => {
    expect(axisAtX(100, { left: 100, width: 980 }, 50)).toBe(0)
    expect(axisAtX(1080, { left: 100, width: 980 }, 50)).toBe(49)
    expect(axisAtX(590, { left: 100, width: 980 }, 50)).toBe(24.5)
    expect(axisAtX(20, { left: 100, width: 980 }, 50)).toBe(0)
    expect(axisAtX(2000, { left: 100, width: 980 }, 50)).toBe(49)
  })

  it("turns wheel and trackpad deltas into frames at scrub.wheelPxPerFrame, whichever axis leads", () => {
    expect(wheelFrames({ deltaX: 0, deltaY: 100, deltaMode: 0 }, 50, 800)).toBe(2)
    expect(wheelFrames({ deltaX: -25, deltaY: 4, deltaMode: 0 }, 50, 800)).toBe(-0.5)
    expect(wheelFrames({ deltaX: 0, deltaY: 3, deltaMode: 1 }, 50, 800)).toBeCloseTo((3 * 16) / 50)
    expect(wheelFrames({ deltaX: 0, deltaY: -1, deltaMode: 2 }, 50, 800)).toBe(-16)
  })

  it("steps the Slider's keys from where the playhead is heading, inside the timeline", () => {
    expect(keyTarget("ArrowRight", false, round(10), 50)).toBe(11)
    expect(keyTarget("ArrowLeft", false, round(10), 50)).toBe(9)
    expect(keyTarget("ArrowUp", false, round(10), 50)).toBe(11)
    expect(keyTarget("PageUp", false, round(10), 50)).toBe(20)
    expect(keyTarget("PageDown", false, round(5), 50)).toBe(1)
    expect(keyTarget("ArrowRight", true, round(45), 50)).toBe(50)
    expect(keyTarget("Home", false, round(10), 50)).toBe(1)
    expect(keyTarget("End", false, round(10), 50)).toBe(50)
    expect(keyTarget("a", false, round(10), 50)).toBeNull()
  })

  it("heads for a fast scrub's target, and otherwise for the frame nearest the playhead", () => {
    expect(destination(tl, { state: { tag: "settling", from: ms(0), to: ms(30_000), startedAt: 0, durationMs: 300, resume: false }, at: ms(9000) })).toBe(11)
    expect(destination(tl, { state: { tag: "playing", from: ms(0), startedAt: 0 }, at: ms(10_400) })).toBe(4)
  })
})

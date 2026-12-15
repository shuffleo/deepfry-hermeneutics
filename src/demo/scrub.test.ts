import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Clock } from "@/engine/clock"
import { createPlayer } from "@/engine/engine"
import type { TransportEvent } from "@/engine/player"
import { hkManifest } from "@/model/fixtures"
import { buildTimeline } from "@/model/timeline"
import { ms, round } from "@/model/types"
import { SETTING_KEYS } from "@/settings/registry"
import { DEMO_SETTINGS_KEY } from "@/settings/storage"
import { createSettingsStore } from "@/settings/store"
import { axisAtX, createScrub, destination, keyTarget, wheelFrames } from "./scrub"
import { createDemoStore, DEMO_DEFAULTS, DEMO_KEYS, DEMO_ROWS, type DemoSettings } from "./settings"

// The demo's numbers read on 3 s holds.
const FRAME_MS = 3000
const tl = buildTimeline(hkManifest.view.V_Rounds, FRAME_MS)

// The player's clock and the idle timers move together, a display frame at a time.
function setup(patch: Partial<DemoSettings> = {}, { reducedMotion = false } = {}) {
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
  settings.set("play.frameMs", FRAME_MS)
  const demo = createDemoStore({ devmode: false })
  demo.setMany(patch)
  const player = createPlayer(hkManifest, { clock, settings, reducedMotion: () => reducedMotion, scrub: demo.motion })
  const scrub = createScrub(player, demo)
  const events: TransportEvent[] = []
  player.onTransport((e) => events.push(e))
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
  return { player, scrub, demo, advance, state, events, s: demo.get() }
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

describe("the demo player", () => {
  it("brackets a tap's fast scrub and a drag with scrub-start and scrub-end, and playback carries on through them", () => {
    const { player, advance, events } = setup()
    player.send({ type: "PLAY" })
    advance(1000)
    player.send({ type: "TAP", to: round(5) })
    advance(1000)
    expect(player.snapshot().state.tag).toBe("playing")
    player.send({ type: "PAUSE" })
    player.send({ type: "SCRUB_START", via: "drag" })
    player.send({ type: "SCRUB_MOVE", at: ms(20_000) })
    player.send({ type: "SCRUB_END" })
    advance(1000)
    expect(events.map((e) => e.type)).toEqual(["play", "scrub-start", "scrub-end", "pause", "scrub-start", "scrub-end"])
    expect(events[1]).toMatchObject({ at: 1000, rate: 0 })
    expect(events[2]).toMatchObject({ at: 12_000, anchor: { round: 5, pos: 0 }, rate: 1 })
    expect(events.at(-1)).toMatchObject({ at: 21_000, rate: 0 })
  })

  it("cuts a tap to its frame under reduced motion", () => {
    const { player } = setup({}, { reducedMotion: true })
    player.send({ type: "TAP", to: round(37) })
    expect(player.snapshot()).toEqual({ state: { tag: "paused", at: 108_000 }, at: 108_000 })
  })
})

describe("the skim", () => {
  it("shows the frame under the pointer beside the playhead, and no skim event changes PlayerState", () => {
    const { player, advance } = setup()
    player.send({ type: "TAP", to: round(4) })
    advance(1000)
    const state = player.snapshot().state
    player.send({ type: "SKIM", at: ms(10_400) })
    expect(player.snapshot()).toEqual({ state, at: 9000, skim: { tag: "on", at: 10_400 } })
    player.send({ type: "SKIM", at: ms(30_000) })
    expect(player.snapshot().skim).toEqual({ tag: "on", at: 30_000 })
    player.send({ type: "SKIM_LEAVE" })
    advance(1000)
    expect(player.snapshot().state).toBe(state)
    expect(player.snapshot().at).toBe(9000)
  })

  it("fades back to the playhead over skim.leaveMs, and cuts instead under reduced motion", () => {
    const { player, advance, s } = setup()
    player.send({ type: "SKIM", at: ms(10_400) })
    advance(100)
    player.send({ type: "SKIM_LEAVE" })
    expect(player.snapshot().skim).toEqual({ tag: "leaving", from: 10_400, startedAt: 100 })
    advance(s["skim.leaveMs"] - 1)
    expect(player.snapshot().skim?.tag).toBe("leaving")
    advance(1)
    expect(player.snapshot().skim).toBeUndefined()

    const reduced = setup({}, { reducedMotion: true }).player
    reduced.send({ type: "SKIM", at: ms(10_400) })
    reduced.send({ type: "SKIM_LEAVE" })
    expect(reduced.snapshot().skim).toBeUndefined()
  })

  it("keeps playing underneath a skim, and stays off during playback when skim.whilePlaying is off", () => {
    const { player, advance, demo } = setup()
    player.send({ type: "PLAY" })
    player.send({ type: "SKIM", at: ms(60_000) })
    advance(1000)
    expect(player.snapshot()).toMatchObject({ at: 1000, skim: { tag: "on", at: 60_000 } })
    player.send({ type: "SKIM_LEAVE" })
    demo.setMany({ "skim.whilePlaying": "off" })
    player.send({ type: "SKIM", at: ms(60_000) })
    expect(player.snapshot().skim).toBeUndefined()
  })

  it("commits on a click: the playhead takes the skim position and settles on the nearest frame", () => {
    const { player, advance, s } = setup()
    player.send({ type: "SKIM", at: ms(10_400) })
    player.send({ type: "SEEK", at: ms(10_400) })
    expect(player.snapshot()).toMatchObject({ at: 10_400, state: { tag: "settling", to: 9000 } })
    expect(player.snapshot().skim).toBeUndefined()
    advance(s["scrub.settleMs"])
    expect(player.snapshot()).toEqual({ state: { tag: "paused", at: 9000 }, at: 9000 })
  })

  it("plays from the skimmer on Play", () => {
    const { player, advance } = setup()
    player.send({ type: "SKIM", at: ms(10_400) })
    player.send({ type: "PLAY" })
    expect(player.snapshot().skim).toBeUndefined()
    advance(1000)
    expect(player.snapshot()).toMatchObject({ state: { tag: "playing" }, at: 11_400 })
  })

  it("ends when a drag starts on the strip", () => {
    const { player } = setup()
    player.send({ type: "SKIM", at: ms(10_400) })
    player.send({ type: "SCRUB_START", via: "drag" })
    expect(player.snapshot().skim).toBeUndefined()
  })
})

describe("the demo's rows", () => {
  it("are TL7's and OT8's, and none of them is in the register or the analyzer's pane", () => {
    for (const key of DEMO_KEYS) {
      expect(SETTING_KEYS, key).not.toContain(key)
      expect(DEMO_ROWS[key].decision, key).toBe(key.startsWith("outro.stack-grid.") ? "OT8" : "TL7")
    }
    expect(SETTING_KEYS).not.toContain("timeline.kind")
    expect(SETTING_KEYS).not.toContain("timeline.mode")
  })

  it("stay out of the register, and save only under devmode, as changes from their defaults", () => {
    const saved = new Map<string, string>()
    const storage = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k) } as Storage
    createDemoStore({ devmode: false, storage }).setMany({ "strip.h": 90 })
    expect(saved.size).toBe(0)
    const on = createDemoStore({ devmode: true, storage })
    on.setMany({ "strip.h": 90, "skim.leave": "cut" })
    expect(JSON.parse(saved.get(DEMO_SETTINGS_KEY)!)).toEqual({ schema: 1, values: { "strip.h": 90, "skim.leave": "cut" } })
    expect(createDemoStore({ devmode: true, storage }).get()).toMatchObject({ "strip.h": 90, "skim.leave": "cut", "reel.snap": true })
    on.reset()
    expect(saved.size).toBe(0)
  })

  it("drop a saved value their row would refuse", () => {
    const saved = JSON.stringify({ schema: 1, values: { "strip.h": 9999, "skim.leave": "slide", "reel.snap": false } })
    const storage = { getItem: (k: string) => (k === DEMO_SETTINGS_KEY ? saved : null), setItem: () => {}, removeItem: () => {} } as unknown as Storage
    expect(createDemoStore({ devmode: true, storage }).get()).toMatchObject({
      "strip.h": DEMO_DEFAULTS["strip.h"],
      "skim.leave": DEMO_DEFAULTS["skim.leave"],
      "reel.snap": false,
    })
  })

  it("time the fast scrub, the settle and the skim the demo's player runs with", () => {
    const { s } = setup()
    expect(createDemoStore({ devmode: false }).motion.get()).toEqual({
      race: { baseMs: s["scrub.tapBaseMs"], perFrameMs: s["scrub.tapPerFrameMs"], maxMs: s["scrub.tapMaxMs"], ease: s["scrub.tapEase"] },
      settleMs: s["scrub.settleMs"],
      resume: s["scrub.resume"],
      skim: { enabled: s["skim.enabled"], leave: s["skim.leave"], leaveMs: s["skim.leaveMs"], whilePlaying: s["skim.whilePlaying"] },
      skimEnterMs: s["skim.enterMs"],
    })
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

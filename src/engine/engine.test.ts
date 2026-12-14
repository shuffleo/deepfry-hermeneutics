import { describe, expect, it, vi } from "vitest"
import { hkManifest } from "@/model/fixtures"
import { ms, round } from "@/model/types"
import { createSettingsStore } from "@/settings/store"
import type { Clock } from "./clock"
import { createPlayer } from "./engine"
import type { TransportEvent } from "./player"

// Advances in display frames and runs whatever the player scheduled, ending on the exact target time.
function fakeClock(frameMs = 1000 / 60) {
  let t = 0
  let queued: ((now: number) => void)[] = []
  const clock: Clock = {
    now: () => t,
    frame(fn) {
      queued.push(fn)
      return () => {
        queued = queued.filter((f) => f !== fn)
      }
    },
  }
  const advance = (ms: number) => {
    const end = t + ms
    while (t < end) {
      t = Math.min(end, t + frameMs)
      const run = queued
      queued = []
      for (const fn of run) fn(t)
    }
  }
  return { clock, advance, pending: () => queued.length }
}

function setup({ reducedMotion = false } = {}) {
  const fake = fakeClock()
  const settings = createSettingsStore({ devmode: false })
  const player = createPlayer(hkManifest, { clock: fake.clock, settings, reducedMotion: () => reducedMotion })
  const events: TransportEvent[] = []
  player.onTransport((e) => events.push(e))
  return { ...fake, player, events, settings }
}

describe("the player", () => {
  it("starts paused on frame 1", () => {
    const { player } = setup()
    expect(player.snapshot()).toEqual({ state: { tag: "paused", at: 0 }, at: 0 })
  })

  it("plays on the clock, pauses where it stopped, and resumes from there", () => {
    const { player, advance } = setup()
    player.send({ type: "PLAY" })
    advance(1000)
    expect(player.snapshot().at).toBe(1000)

    player.send({ type: "PAUSE" })
    advance(500)
    expect(player.snapshot()).toEqual({ state: { tag: "paused", at: 1000 }, at: 1000 })

    player.send({ type: "PLAY" })
    advance(2000)
    expect(player.snapshot().at).toBe(3000)
  })

  it("ends on the last frame at the timeline's total, and play from the end restarts at frame 1", () => {
    const { player, advance } = setup()
    player.send({ type: "PLAY" })
    advance(147_000 + 500)
    expect(player.snapshot()).toEqual({ state: { tag: "ended" }, at: 147_000 })

    player.send({ type: "PLAY" })
    expect(player.snapshot().at).toBe(0)
    advance(250)
    expect(player.snapshot().at).toBe(250)
  })

  it("tells subscribers about every frame it plays, and stops asking for frames once paused", () => {
    const { player, advance, pending } = setup()
    let calls = 0
    player.subscribe(() => calls++)
    player.send({ type: "PLAY" })
    advance(100)
    expect(calls).toBeGreaterThanOrEqual(6)

    player.send({ type: "PAUSE" })
    advance(100)
    const after = calls
    advance(1000)
    expect(calls).toBe(after)
    expect(pending()).toBe(0)
  })

  it("keeps playing when the stage gets no WebGL context, leaving the canvas hidden over its poster", () => {
    const { player, advance } = setup()
    vi.spyOn(console, "error").mockImplementation(() => {})
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const canvas = document.createElement("canvas")
    vi.spyOn(canvas, "getContext").mockReturnValue(null)

    let unmount = () => {}
    expect(() => (unmount = player.mount(canvas))).not.toThrow()
    expect(canvas.style.visibility).toBe("hidden")
    expect(warn).toHaveBeenCalledOnce()

    player.send({ type: "PLAY" })
    advance(1000)
    expect(player.snapshot().at).toBe(1000)
    unmount()
    vi.restoreAllMocks()
  })

  it("emits play, pause and ended in order with the right anchors", () => {
    const { player, advance, events } = setup()
    player.send({ type: "PLAY" })
    advance(4500)
    player.send({ type: "PAUSE" })
    player.send({ type: "PAUSE" })
    player.send({ type: "PLAY" })
    advance(147_000)
    expect(events).toEqual([
      { type: "play", at: 0, anchor: { round: 1, pos: 0 }, rate: 1 },
      { type: "pause", at: 4500, anchor: { round: 2, pos: 0.5 }, rate: 0 },
      { type: "play", at: 4500, anchor: { round: 2, pos: 0.5 }, rate: 1 },
      { type: "ended", at: 147_000, anchor: { round: 50, pos: 0 }, rate: 0 },
    ])
  })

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
    const { player } = setup({ reducedMotion: true })
    player.send({ type: "TAP", to: round(37) })
    expect(player.snapshot()).toEqual({ state: { tag: "paused", at: 108_000 }, at: 108_000 })
  })

  it("reports a step's cut as a seek, paused or playing, and nothing for a step that stays put", () => {
    const { player, advance, events } = setup()
    player.send({ type: "STEP", dir: 1 })
    player.send({ type: "STEP", dir: -1 })
    player.send({ type: "STEP", dir: -1 })
    player.send({ type: "PLAY" })
    advance(1500)
    player.send({ type: "STEP", dir: 1 })
    expect(events).toEqual([
      { type: "seek", at: 3000, anchor: { round: 2, pos: 0 }, rate: 0 },
      { type: "seek", at: 0, anchor: { round: 1, pos: 0 }, rate: 0 },
      { type: "play", at: 0, anchor: { round: 1, pos: 0 }, rate: 1 },
      { type: "seek", at: 3000, anchor: { round: 2, pos: 0 }, rate: 1 },
    ])
  })

  it("brackets a shuttle with scrub-start and scrub-end, with its signed rate as it ramps", () => {
    const { player, advance, events } = setup()
    player.send({ type: "TAP", to: round(10) })
    advance(1000)
    events.length = 0
    player.send({ type: "SHUTTLE_START", dir: -1 })
    advance(1500)
    player.send({ type: "SHUTTLE_END" })
    advance(1000)
    expect(events[0]).toEqual({ type: "scrub-start", at: 27_000, anchor: { round: 10, pos: 0 }, rate: -2 })
    expect(events.filter((e) => e.type === "rate").map((e) => Math.round(e.rate))).toEqual([-3, -4, -5, -6, -7, -8])
    // 1500 ms of the 2× to 8× ramp covers 7.5 s, so the release lands on the frame before 0:19.5.
    expect(events.at(-1)).toEqual({ type: "scrub-end", at: 18_000, anchor: { round: 7, pos: 0 }, rate: 0 })
    expect(player.snapshot().state).toEqual({ tag: "paused", at: 18_000 })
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
    const { player, advance, settings } = setup()
    const leaveMs = settings.get()["skim.leaveMs"]
    player.send({ type: "SKIM", at: ms(10_400) })
    advance(100)
    player.send({ type: "SKIM_LEAVE" })
    expect(player.snapshot().skim).toEqual({ tag: "leaving", from: 10_400, startedAt: 100 })
    advance(leaveMs - 1)
    expect(player.snapshot().skim?.tag).toBe("leaving")
    advance(1)
    expect(player.snapshot().skim).toBeUndefined()

    const reduced = setup({ reducedMotion: true }).player
    reduced.send({ type: "SKIM", at: ms(10_400) })
    reduced.send({ type: "SKIM_LEAVE" })
    expect(reduced.snapshot().skim).toBeUndefined()
  })

  it("keeps playing underneath a skim, and stays off during playback when skim.whilePlaying is off", () => {
    const { player, advance, settings } = setup()
    player.send({ type: "PLAY" })
    player.send({ type: "SKIM", at: ms(60_000) })
    advance(1000)
    expect(player.snapshot()).toMatchObject({ at: 1000, skim: { tag: "on", at: 60_000 } })
    player.send({ type: "SKIM_LEAVE" })
    settings.set("skim.whilePlaying", "off")
    player.send({ type: "SKIM", at: ms(60_000) })
    expect(player.snapshot().skim).toBeUndefined()
  })

  it("commits on a click: the playhead takes the skim position and settles on the nearest frame", () => {
    const { player, advance, settings } = setup()
    player.send({ type: "SKIM", at: ms(10_400) })
    player.send({ type: "SEEK", at: ms(10_400) })
    expect(player.snapshot()).toMatchObject({ at: 10_400, state: { tag: "settling", to: 9000 } })
    expect(player.snapshot().skim).toBeUndefined()
    advance(settings.get()["scrub.settleMs"])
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

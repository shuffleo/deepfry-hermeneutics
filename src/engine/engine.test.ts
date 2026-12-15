import { describe, expect, it, vi } from "vitest"
import { hkManifest } from "@/model/fixtures"
import { startOf } from "@/model/timeline"
import { round } from "@/model/types"
import { createSettingsStore } from "@/settings/store"
import type { Clock } from "./clock"
import { createPlayer } from "./engine"
import type { TransportEvent } from "./player"

// Advances in display frames and runs whatever the player scheduled, ending on the exact target time.
export function fakeClock(frameMs = 1000 / 60) {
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
  it("starts paused on frame 1, on a timeline of play.frameMs holds", () => {
    const { player, settings } = setup()
    expect(player.snapshot()).toEqual({ state: { tag: "paused", at: 0 }, at: 0 })
    expect(player.timeline().total).toBe((hkManifest.view.V_Rounds - 1) * settings.get()["play.frameMs"])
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
    const total = player.timeline().total
    player.send({ type: "PLAY" })
    advance(total + 500)
    expect(player.snapshot()).toEqual({ state: { tag: "ended" }, at: total })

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
    const total = player.timeline().total
    player.send({ type: "PLAY" })
    advance(4500)
    player.send({ type: "PAUSE" })
    player.send({ type: "PAUSE" })
    player.send({ type: "PLAY" })
    advance(total)
    expect(events).toEqual([
      { type: "play", at: 0, anchor: { round: 1, pos: 0 }, rate: 1 },
      { type: "pause", at: 4500, anchor: { round: 5, pos: 0.5 }, rate: 0 },
      { type: "play", at: 4500, anchor: { round: 5, pos: 0.5 }, rate: 1 },
      { type: "ended", at: total, anchor: { round: 50, pos: 0 }, rate: 0 },
    ])
  })

  it("seeks a tapped page at once, with playback carrying on from it, and under reduced motion alike (TL3)", () => {
    for (const reducedMotion of [false, true]) {
      const { player, advance, events } = setup({ reducedMotion })
      const tl = player.timeline()
      player.send({ type: "PLAY" })
      advance(1000)
      player.send({ type: "TAP", to: round(5) })
      expect(player.snapshot()).toEqual({ state: { tag: "playing", from: startOf(tl, 5), startedAt: 1000 }, at: startOf(tl, 5) })
      player.send({ type: "PAUSE" })
      player.send({ type: "TAP", to: round(37) })
      expect(player.snapshot()).toEqual({ state: { tag: "paused", at: startOf(tl, 37) }, at: startOf(tl, 37) })
      expect(events).toEqual([
        { type: "play", at: 0, anchor: { round: 1, pos: 0 }, rate: 1 },
        { type: "seek", at: startOf(tl, 5), anchor: { round: 5, pos: 0 }, rate: 1 },
        { type: "pause", at: startOf(tl, 5), anchor: { round: 5, pos: 0 }, rate: 0 },
        { type: "seek", at: startOf(tl, 37), anchor: { round: 37, pos: 0 }, rate: 0 },
      ])
    }
  })

  it("reports a step as a seek, paused or playing, and nothing for a step that stays put", () => {
    const { player, advance, events } = setup()
    const tl = player.timeline()
    player.send({ type: "STEP", dir: 1 })
    player.send({ type: "STEP", dir: -1 })
    player.send({ type: "STEP", dir: -1 })
    player.send({ type: "PLAY" })
    advance(1500)
    player.send({ type: "STEP", dir: 1 })
    expect(events).toEqual([
      { type: "seek", at: startOf(tl, 2), anchor: { round: 2, pos: 0 }, rate: 0 },
      { type: "seek", at: 0, anchor: { round: 1, pos: 0 }, rate: 0 },
      { type: "play", at: 0, anchor: { round: 1, pos: 0 }, rate: 1 },
      { type: "seek", at: startOf(tl, 3), anchor: { round: 3, pos: 0 }, rate: 1 },
    ])
  })

  it("brackets a shuttle with scrub-start and scrub-end, with its signed rate as it ramps, and lands at once (TR4)", () => {
    const { player, advance, events } = setup()
    const tl = player.timeline()
    player.send({ type: "TAP", to: round(30) })
    events.length = 0
    player.send({ type: "SHUTTLE_START", dir: -1 })
    advance(1500)
    player.send({ type: "SHUTTLE_END" })
    expect(events[0]).toEqual({ type: "scrub-start", at: startOf(tl, 30), anchor: { round: 30, pos: 0 }, rate: -2 })
    expect(events.filter((e) => e.type === "rate").map((e) => Math.round(e.rate))).toEqual([-3, -4, -5, -6, -7, -8])
    // 1500 ms of the 2× to 8× ramp covers 7.5 s of 1 s holds, so the release lands on the frame before R22+0.50.
    expect(events.at(-1)).toEqual({ type: "scrub-end", at: startOf(tl, 22), anchor: { round: 22, pos: 0 }, rate: 0 })
    expect(player.snapshot().state).toEqual({ tag: "paused", at: startOf(tl, 22) })
  })

  it("rebuilds the timeline when play.frameMs changes, keeping the playhead on its frame (TR7)", () => {
    const { player, advance, settings } = setup()
    player.send({ type: "TAP", to: round(10) })
    const before = player.timeline()
    let calls = 0
    player.subscribe(() => calls++)
    settings.set("play.frameMs", 2000)
    expect(player.timeline()).not.toBe(before)
    expect(player.timeline().total).toBe(49 * 2000)
    expect(player.snapshot()).toEqual({ state: { tag: "paused", at: startOf(player.timeline(), 10) }, at: startOf(player.timeline(), 10) })
    expect(calls).toBe(1)

    player.send({ type: "PLAY" })
    advance(2000)
    expect(player.snapshot().at).toBe(startOf(player.timeline(), 11))
    settings.set("play.frameMs", 300)
    expect(player.timeline().starts[1]).toBe(500)
  })
})

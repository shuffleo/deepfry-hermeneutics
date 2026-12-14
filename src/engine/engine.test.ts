import { describe, expect, it, vi } from "vitest"
import { hkManifest } from "@/model/fixtures"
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

function setup() {
  const fake = fakeClock()
  const settings = createSettingsStore({ devmode: false })
  const player = createPlayer(hkManifest, { clock: fake.clock, settings })
  const events: TransportEvent[] = []
  player.onTransport((e) => events.push(e))
  return { ...fake, player, events }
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
})

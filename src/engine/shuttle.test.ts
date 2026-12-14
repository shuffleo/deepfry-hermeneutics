import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Dir } from "@/model/hold"
import { createSettingsStore } from "@/settings/store"
import type { Player, PlayerInput } from "./player"
import { pagerHold, transportHold } from "./shuttle"

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

const now = () => Date.now()

function recording() {
  const sent: PlayerInput[] = []
  const player = { send: (e: PlayerInput) => void sent.push(e) } as Player
  const settings = createSettingsStore({ devmode: false })
  return { sent, settings, hold: transportHold(player, settings, now) }
}

describe("the transport hold", () => {
  it("steps once on the release of a press shorter than hold.ms", () => {
    const { sent, settings, hold } = recording()
    hold.press(1, "key")
    vi.advanceTimersByTime(settings.get()["hold.ms"] - 1)
    expect(sent).toEqual([])
    hold.release()
    expect(sent).toEqual([{ type: "STEP", dir: 1 }])
  })

  it("starts a shuttle once the press reaches hold.ms and ends it on release, with no step", () => {
    const { sent, settings, hold } = recording()
    hold.press(-1, "pointer")
    vi.advanceTimersByTime(settings.get()["hold.ms"])
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: -1 }])
    vi.advanceTimersByTime(2000)
    hold.release()
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: -1 }, { type: "SHUTTLE_END" }])
  })

  it("reads hold.ms at each press", () => {
    const { sent, settings, hold } = recording()
    settings.set("hold.ms", 200)
    hold.press(1, "key")
    vi.advanceTimersByTime(200)
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: 1 }])
  })

  it("ignores a second press while one is held, and a release with nothing held", () => {
    const { sent, hold } = recording()
    hold.release()
    hold.press(1, "key")
    hold.press(-1, "pointer")
    hold.release()
    hold.release()
    expect(sent).toEqual([{ type: "STEP", dir: 1 }])
  })

  it("drops a canceled press without a step, and lands a canceled shuttle", () => {
    const { sent, settings, hold } = recording()
    hold.press(1, "pointer")
    hold.cancel()
    vi.advanceTimersByTime(settings.get()["hold.ms"] * 2)
    expect(sent).toEqual([])
    hold.press(1, "pointer")
    vi.advanceTimersByTime(settings.get()["hold.ms"])
    hold.dispose()
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: 1 }, { type: "SHUTTLE_END" }])
  })
})

describe("the page wheel hold", () => {
  function pager() {
    const steps: Dir[] = []
    const settings = createSettingsStore({ devmode: false })
    return { steps, settings, hold: pagerHold((dir) => steps.push(dir), settings, now) }
  }

  it("pages once for a short press", () => {
    const { steps, hold } = pager()
    hold.press(-1, "pointer")
    vi.advanceTimersByTime(100)
    hold.release()
    expect(steps).toEqual([-1])
  })

  it("starts paging after hold.ms, then repeats every pagewheel.repeatMs until release", () => {
    const { steps, settings, hold } = pager()
    const { "hold.ms": holdMs, "pagewheel.repeatMs": repeatMs } = settings.get()
    expect(repeatMs).toBe(80)
    hold.press(1, "pointer")
    vi.advanceTimersByTime(holdMs - 1)
    expect(steps).toEqual([])
    vi.advanceTimersByTime(1)
    expect(steps).toEqual([1])
    vi.advanceTimersByTime(repeatMs - 1)
    expect(steps).toEqual([1])
    vi.advanceTimersByTime(1)
    expect(steps).toEqual([1, 1])
    vi.advanceTimersByTime(repeatMs * 3)
    expect(steps).toEqual([1, 1, 1, 1, 1])
    hold.release()
    vi.advanceTimersByTime(repeatMs * 3)
    expect(steps).toEqual([1, 1, 1, 1, 1])
  })

  it("stops repeating when disposed mid-hold", () => {
    const { steps, settings, hold } = pager()
    hold.press(-1, "pointer")
    vi.advanceTimersByTime(settings.get()["hold.ms"])
    hold.dispose()
    vi.advanceTimersByTime(1000)
    expect(steps).toEqual([-1])
  })
})

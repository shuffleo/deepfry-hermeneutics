import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createSettingsStore } from "@/settings/store"
import type { Player, PlayerInput } from "./player"
import { holdPointer, transportHold } from "./shuttle"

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

// TL4: a press on a page wheel key, held until that pointer lifts.
describe("a wheel key press", () => {
  const pointer = (type: string, pointerId = 1) => new PointerEvent(type, { pointerId, bubbles: true })

  it("steps for a press 1 ms shorter than hold.ms and shuttles for one 1 ms longer, landing on release", () => {
    const { sent, settings, hold } = recording()
    const holdMs = settings.get()["hold.ms"]
    holdPointer(hold, 1, pointer("pointerdown"))
    vi.advanceTimersByTime(holdMs - 1)
    dispatchEvent(pointer("pointerup"))
    expect(sent).toEqual([{ type: "STEP", dir: 1 }])

    sent.length = 0
    holdPointer(hold, -1, pointer("pointerdown"))
    vi.advanceTimersByTime(holdMs + 1)
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: -1 }])
    vi.advanceTimersByTime(2000)
    dispatchEvent(pointer("pointerup"))
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: -1 }, { type: "SHUTTLE_END" }])
  })

  it("follows only its own pointer, and lands when the browser takes the pointer back", () => {
    const { sent, settings, hold } = recording()
    holdPointer(hold, 1, pointer("pointerdown", 7))
    vi.advanceTimersByTime(settings.get()["hold.ms"])
    dispatchEvent(pointer("pointerup", 8))
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: 1 }])
    dispatchEvent(pointer("pointercancel", 7))
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: 1 }, { type: "SHUTTLE_END" }])
    dispatchEvent(pointer("pointerup", 7))
    expect(sent).toHaveLength(2)
  })
})

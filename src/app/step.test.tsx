import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Player, PlayerInput, PlayerSnapshot } from "@/engine/player"
import { hkManifest, hkTimeline } from "@/model/fixtures"
import { ms } from "@/model/types"
import { DEFAULTS } from "@/settings/file"
import { EditorView } from "./Editor"

const HOLD_MS = DEFAULTS["hold.ms"]

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

// A player that records what it is sent and holds frame 1.
function recording() {
  const snap: PlayerSnapshot = { state: { tag: "paused", at: ms(0) }, at: ms(0) }
  const sent: PlayerInput[] = []
  const player: Player = {
    mount: () => () => {},
    timeline: () => hkTimeline,
    send: (e) => void sent.push(e),
    snapshot: () => snap,
    subscribe: () => () => {},
    onTransport: () => () => {},
  }
  render(<EditorView manifest={hkManifest} player={player} />)
  return sent
}

const arrow = (key: "ArrowLeft" | "ArrowRight", target: Element = document.body) => ({
  down: (repeat = false) => fireEvent.keyDown(target, { key, code: key, repeat }),
  up: () => fireEvent.keyUp(target, { key, code: key }),
})

describe("the arrow keys", () => {
  it("send STEP for a short press, one frame in the arrow's direction", () => {
    const sent = recording()
    const right = arrow("ArrowRight")
    right.down()
    vi.advanceTimersByTime(HOLD_MS - 1)
    right.up()
    const left = arrow("ArrowLeft")
    left.down()
    left.up()
    expect(sent).toEqual([
      { type: "STEP", dir: 1 },
      { type: "STEP", dir: -1 },
    ])
  })

  it("shuttle while held for hold.ms, through the key's own repeats, until the key comes up", () => {
    const sent = recording()
    const left = arrow("ArrowLeft")
    left.down()
    vi.advanceTimersByTime(HOLD_MS)
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: -1 }])
    left.down(true)
    left.down(true)
    vi.advanceTimersByTime(2000)
    left.up()
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: -1 }, { type: "SHUTTLE_END" }])
  })

  it("land a running shuttle when the window loses focus", () => {
    const sent = recording()
    arrow("ArrowRight").down()
    vi.advanceTimersByTime(HOLD_MS)
    fireEvent.blur(window)
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: 1 }, { type: "SHUTTLE_END" }])
  })

  it("stay with the page wheel while it has focus", () => {
    const sent = recording()
    const slider = screen.getByRole("slider", { name: "Frames" })
    slider.focus()
    const right = arrow("ArrowRight", slider)
    right.down()
    right.up()
    expect(sent.map((e) => e.type)).toEqual(["TAP"])
  })

  it("stay with a focused text field", () => {
    const sent = recording()
    const field = document.body.appendChild(Object.assign(document.createElement("input"), { type: "text" }))
    field.focus()
    const left = arrow("ArrowLeft", field)
    left.down()
    left.up()
    field.remove()
    expect(sent).toEqual([])
  })
})

describe("the page wheel's keys", () => {
  const key = (name: "Previous page" | "Next page") => screen.getByRole("button", { name })
  const press = (el: Element) => fireEvent.pointerDown(el, { pointerId: 1, button: 0, isPrimary: true })

  it("replace the transport's previous and next keys (TR1)", () => {
    recording()
    expect(screen.queryByRole("button", { name: "Previous frame" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Next frame" })).toBeNull()
    expect(key("Previous page")).toBeInTheDocument()
    expect(key("Next page")).toBeInTheDocument()
  })

  it("land a shuttle when the browser cancels the pointer", () => {
    const sent = recording()
    press(key("Next page"))
    vi.advanceTimersByTime(HOLD_MS)
    fireEvent.pointerCancel(key("Next page"), { pointerId: 1 })
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: 1 }, { type: "SHUTTLE_END" }])
  })
})

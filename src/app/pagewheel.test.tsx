import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Player, PlayerInput, PlayerSnapshot } from "@/engine/player"
import { hkManifest, hkTimeline } from "@/model/fixtures"
import { startOf } from "@/model/timeline"
import { ms, round } from "@/model/types"
import { DEFAULTS } from "@/settings/file"
import { settingsStore } from "@/settings/store"
import { EditorView } from "./Editor"

const HOLD_MS = DEFAULTS["hold.ms"]
const FRAME_MS = DEFAULTS["play.frameMs"]

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  settingsStore().reset()
  vi.useRealTimers()
})

const paused = (at: number): PlayerSnapshot => ({ state: { tag: "paused", at: ms(at) }, at: ms(at) })
const at10 = startOf(hkTimeline, round(10))

function recording(first = paused(at10)) {
  let snap = first
  const listeners = new Set<() => void>()
  const sent: PlayerInput[] = []
  const player: Player = {
    mount: () => () => {},
    timeline: () => hkTimeline,
    send: (e) => void sent.push(e),
    snapshot: () => snap,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    onTransport: () => () => {},
  }
  const view = render(<EditorView manifest={hkManifest} player={player} />)
  const show = (next: PlayerSnapshot) =>
    act(() => {
      snap = next
      for (const fn of listeners) fn()
    })
  return { sent, show, view }
}

const wheel = () => screen.getByRole("slider", { name: "Frames" })
const down = (key: Element) => fireEvent.pointerDown(key, { pointerId: 1, button: 0, isPrimary: true })
const up = (key: Element) => {
  fireEvent.pointerUp(window, { pointerId: 1, button: 0, isPrimary: true })
  fireEvent.click(key, { detail: 1 })
}

describe("the page wheel", () => {
  it("is the analyzer's only timeline: no strip, reel, tiles or skimmer, and no Timeline slider (TL1)", () => {
    const { view } = recording()
    expect(view.container.querySelector('[data-region="timeline"] [data-part="pagewheel"]')).not.toBeNull()
    expect(view.container.querySelector('[data-part="strip"], [data-part="reel"], [data-part="tiles"], [data-part="skimmer"]')).toBeNull()
    expect(screen.queryByRole("slider", { name: "Timeline" })).toBeNull()
    expect(screen.getByRole("navigation", { name: "Frames" })).toBeInTheDocument()
    expect(wheel()).toHaveAttribute("aria-valuemax", String(hkManifest.view.V_Rounds))
  })

  it("shows the round under the playhead, through a frame's hold and on to the next", () => {
    const { show } = recording()
    expect(wheel()).toHaveAttribute("aria-valuenow", "10")
    show(paused(at10 + FRAME_MS - 1))
    expect(wheel()).toHaveAttribute("aria-valuenow", "10")
    show({ state: { tag: "playing", from: at10, startedAt: 0 }, at: ms(at10 + FRAME_MS) })
    expect(wheel()).toHaveAttribute("aria-valuenow", "11")
  })

  it("seeks to a page chosen on the wheel, and keeps the arrows on the wheel while it has focus (TL3)", () => {
    const { sent } = recording()
    wheel().focus()
    fireEvent.keyDown(wheel(), { key: "ArrowRight", code: "ArrowRight" })
    fireEvent.keyUp(wheel(), { key: "ArrowRight", code: "ArrowRight" })
    expect(sent).toEqual([{ type: "TAP", to: 11 }])
  })

  it("steps for a press 1 ms shorter than hold.ms, and the kit's own repeat never pages (TL4)", () => {
    const { sent } = recording()
    const next = screen.getByRole("button", { name: "Next page" })
    down(next)
    vi.advanceTimersByTime(HOLD_MS - 1)
    up(next)
    vi.advanceTimersByTime(2000)
    expect(sent).toEqual([{ type: "STEP", dir: 1 }])
  })

  it("shuttles for a press 1 ms longer than hold.ms until release, with no step on the way (TL4, TR3)", () => {
    const { sent } = recording()
    const previous = screen.getByRole("button", { name: "Previous page" })
    down(previous)
    vi.advanceTimersByTime(HOLD_MS + 1)
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: -1 }])
    vi.advanceTimersByTime(2000)
    expect(sent).toHaveLength(1)
    up(previous)
    expect(sent).toEqual([{ type: "SHUTTLE_START", dir: -1 }, { type: "SHUTTLE_END" }])
  })

  it("steps once for Enter, Space or a screen reader on its keys, and opens no context menu on a long press", () => {
    const { sent } = recording()
    fireEvent.click(screen.getByRole("button", { name: "Next page" }), { detail: 0 })
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }), { detail: 0 })
    expect(sent).toEqual([
      { type: "STEP", dir: 1 },
      { type: "STEP", dir: -1 },
    ])
    const menu = fireEvent.contextMenu(screen.getByRole("button", { name: "Next page" }))
    expect(menu).toBe(false)
  })
})

import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Player, PlayerInput, PlayerSnapshot } from "@/engine/player"
import { hkManifest } from "@/model/fixtures"
import { ms } from "@/model/types"
import { DEFAULTS } from "@/settings/file"
import { settingsStore } from "@/settings/store"
import { EditorView } from "./Editor"

const HOLD_MS = DEFAULTS["hold.ms"]
const REPEAT_MS = DEFAULTS["pagewheel.repeatMs"]

beforeEach(() => {
  vi.useFakeTimers()
  settingsStore().set("timeline.kind", "pagewheel")
})

afterEach(() => {
  settingsStore().reset()
  vi.useRealTimers()
})

const paused = (at: number): PlayerSnapshot => ({ state: { tag: "paused", at: ms(at) }, at: ms(at) })

function recording(first = paused(27_000)) {
  let snap = first
  const listeners = new Set<() => void>()
  const sent: PlayerInput[] = []
  const player: Player = {
    mount: () => () => {},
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

describe("the page wheel", () => {
  it("takes the filmstrip's place, with the hidden timeline Slider still there for the adjust gesture", () => {
    const { view } = recording()
    const region = view.container.querySelector('[data-region="timeline"]')!
    expect(region).toHaveAttribute("data-mode", "pagewheel")
    expect(view.container.querySelector('[data-part="tiles"]')).toBeNull()
    expect(screen.getByRole("navigation", { name: "Frames" })).toBeInTheDocument()
    expect(screen.getByRole("slider", { name: "Timeline" })).toBeInTheDocument()
    expect(wheel()).toHaveAttribute("aria-valuemax", "50")
  })

  it("shows the round under the playhead, and the round a fast scrub is heading for", () => {
    const { show } = recording()
    expect(wheel()).toHaveAttribute("aria-valuenow", "10")
    show(paused(28_500))
    expect(wheel()).toHaveAttribute("aria-valuenow", "10")
    show({ state: { tag: "settling", from: ms(28_500), to: ms(60_000), startedAt: 0, durationMs: 400, resume: false }, at: ms(31_000) })
    expect(wheel()).toHaveAttribute("aria-valuenow", "21")
  })

  it("fast-scrubs to a page chosen on the wheel, and keeps the arrows on the wheel while it has focus", () => {
    const { sent } = recording()
    wheel().focus()
    fireEvent.keyDown(wheel(), { key: "ArrowRight", code: "ArrowRight" })
    fireEvent.keyUp(wheel(), { key: "ArrowRight", code: "ArrowRight" })
    expect(sent).toEqual([{ type: "TAP", to: 11 }])
  })

  it("steps one frame for a tap on its keys and for Enter, Space or a screen reader on them", () => {
    const { sent } = recording()
    const next = screen.getByRole("button", { name: "Next page" })
    fireEvent.pointerDown(next, { pointerId: 1, button: 0, isPrimary: true })
    vi.advanceTimersByTime(100)
    fireEvent.pointerUp(window, { pointerId: 1, button: 0, isPrimary: true })
    fireEvent.click(next, { detail: 1 })
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }), { detail: 0 })
    expect(sent).toEqual([
      { type: "STEP", dir: 1 },
      { type: "STEP", dir: -1 },
    ])
  })

  it("keeps paging while a key is held: after hold.ms, then every pagewheel.repeatMs", () => {
    const { sent } = recording()
    const previous = screen.getByRole("button", { name: "Previous page" })
    fireEvent.pointerDown(previous, { pointerId: 1, button: 0, isPrimary: true })
    vi.advanceTimersByTime(HOLD_MS - 1)
    expect(sent).toEqual([])
    vi.advanceTimersByTime(1)
    expect(sent).toEqual([{ type: "STEP", dir: -1 }])
    vi.advanceTimersByTime(REPEAT_MS * 3)
    expect(sent).toHaveLength(4)
    fireEvent.pointerUp(window, { pointerId: 1, button: 0, isPrimary: true })
    fireEvent.click(previous, { detail: 1 })
    vi.advanceTimersByTime(REPEAT_MS * 3)
    expect(sent).toHaveLength(4)
    expect(new Set(sent.map((e) => (e.type === "STEP" ? e.dir : 0)))).toEqual(new Set([-1]))
  })
})

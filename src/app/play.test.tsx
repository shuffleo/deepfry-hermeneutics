import { act, fireEvent, render, screen } from "@testing-library/react"
import { Dialog, DialogContent, DialogTitle } from "@ui-sdk/react/dialog"
import { afterEach, describe, expect, it } from "vitest"
import type { Player, PlayerInput, PlayerSnapshot } from "@/engine/player"
import { hkManifest, hkTimeline } from "@/model/fixtures"
import { startOf } from "@/model/timeline"
import { ms, round } from "@/model/types"
import { settingsStore } from "@/settings/store"
import { EditorView } from "./Editor"

const paused = (at: number): PlayerSnapshot => ({ state: { tag: "paused", at: ms(at) }, at: ms(at) })
const playing = (at: number): PlayerSnapshot => ({ state: { tag: "playing", from: ms(0), startedAt: 0 }, at: ms(at) })

// A player that records what it is sent and shows whatever snapshot the test sets.
function recording() {
  let snap = paused(0)
  const listeners = new Set<() => void>()
  const sent: PlayerInput["type"][] = []
  const player: Player = {
    mount: () => () => {},
    timeline: () => hkTimeline,
    send: (e) => void sent.push(e.type),
    snapshot: () => snap,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    onTransport: () => () => {},
  }
  const show = (next: PlayerSnapshot) =>
    act(() => {
      snap = next
      for (const fn of listeners) fn()
    })
  return { player, sent, show }
}

const space = (target: Element = document.body) => fireEvent.keyDown(target, { key: " ", code: "Space" })

afterEach(() => settingsStore().reset())

describe("play and pause", () => {
  it("has a default primary Play key and can hide it in devmode (TR1)", () => {
    const { player } = recording()
    render(<EditorView manifest={hkManifest} player={player} />)
    expect(screen.getByRole("button", { name: "Play" })).toHaveAttribute("data-tone", "primary")
    expect(screen.queryByRole("button", { name: /previous frame|next frame/i })).toBeNull()
    act(() => settingsStore().set("play.touchKey", false))
    expect(screen.queryByRole("button", { name: "Play" })).toBeNull()
  })

  it("starts with a Play triangle and names Space as its shortcut", () => {
    settingsStore().set("play.touchKey", true)
    const { player } = recording()
    render(<EditorView manifest={hkManifest} player={player} />)
    const play = screen.getByRole("button", { name: "Play" })
    expect(play).toHaveAttribute("aria-pressed", "false")
    expect(play.querySelector('[data-part="transport-symbol"]')).not.toHaveAttribute("data-playing")
    expect(play).toHaveAttribute("aria-keyshortcuts", "Space")
  })

  it("sends PLAY when pressed, shows pressed while playing, and sends PAUSE on the next press", () => {
    settingsStore().set("play.touchKey", true)
    const { player, sent, show } = recording()
    render(<EditorView manifest={hkManifest} player={player} />)
    const play = screen.getByRole("button", { name: "Play" })
    fireEvent.click(play)
    expect(sent).toEqual(["PLAY"])

    show(playing(1200))
    expect(play).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "Stop" })).toBe(play)
    expect(play.querySelector('[data-part="transport-symbol"]')).toHaveAttribute("data-playing")
    fireEvent.click(play)
    expect(sent).toEqual(["PLAY", "PAUSE"])
  })

  it("toggles on Space", () => {
    const { player, sent, show } = recording()
    render(<EditorView manifest={hkManifest} player={player} />)
    space()
    expect(sent).toEqual(["PLAY"])
    show(playing(500))
    space()
    expect(sent).toEqual(["PLAY", "PAUSE"])
  })

  it("leaves Space to a focused text field", () => {
    const { player, sent } = recording()
    render(
      <>
        <EditorView manifest={hkManifest} player={player} />
        <input aria-label="Search" />
      </>,
    )
    const field = screen.getByRole("textbox", { name: "Search" })
    field.focus()
    space(field)
    expect(sent).toEqual([])
  })

  it("leaves Space alone while a dialog is open", () => {
    const { player, sent } = recording()
    render(
      <>
        <EditorView manifest={hkManifest} player={player} />
        <Dialog defaultOpen>
          <DialogContent>
            <DialogTitle>About</DialogTitle>
          </DialogContent>
        </Dialog>
      </>,
    )
    space()
    expect(sent).toEqual([])
  })

  it("names the round in the stage caption only once the playhead settles", () => {
    const { player, show } = recording()
    render(<EditorView manifest={hkManifest} player={player} />)
    const caption = () => screen.getByRole("figure").textContent
    show(playing(startOf(hkTimeline, round(4)) + 500))
    expect(caption()).toContain("Round 1 of 50.")
    show(playing(startOf(hkTimeline, round(6))))
    expect(caption()).toContain("Round 1 of 50.")
    show(paused(startOf(hkTimeline, round(3))))
    expect(caption()).toContain("Round 3 of 50.")
  })
})

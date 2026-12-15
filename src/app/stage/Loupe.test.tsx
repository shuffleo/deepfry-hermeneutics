import { act, fireEvent, render, screen } from "@testing-library/react"
import { gsap } from "gsap"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Player, TransportEvent } from "@/engine/player"
import { hkManifest, hkTimeline } from "@/model/fixtures"
import { msOf } from "@/model/timeline"
import { ms, round, type Note, type ViewManifest } from "@/model/types"
import { settingsStore } from "@/settings/store"
import { EditorView } from "../Editor"
import { inspectorOf } from "../analyzer/inspect"
import { loupeOf } from "../loupe"

const held = { state: { tag: "paused", at: ms(0) }, at: ms(0) } as const
const stillPlayer = (): Player => ({
  mount: () => () => {},
    timeline: () => hkTimeline,
  send: () => {},
  snapshot: () => held,
  subscribe: () => () => {},
  onTransport: () => () => {},
})

// jsdom reads every media query as false: a coarse pointer and full motion. These specs want a fine pointer.
function pointer(fine: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: fine && query === "(pointer: fine)",
        media: query,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  )
}

// Runs every GSAP tween to the given share of its length.
const motion = (progress = 1) =>
  act(() => {
    for (const t of gsap.globalTimeline.getChildren()) t.progress(progress)
  })

const key = () => screen.getByRole("button", { name: "Loupe" })
const magnifier = () => screen.queryByRole("application")

// jsdom has no pointer capture, which a press on the magnifier takes for its drag.
HTMLElement.prototype.setPointerCapture = () => {}

// A press on the magnifier and a release `by` px away.
function press(el: Element, by: number, pointerType = "mouse") {
  const at = { pointerId: 1, button: 0, isPrimary: true, pointerType }
  fireEvent.pointerDown(el, { ...at, clientX: 100, clientY: 100 })
  fireEvent.pointerMove(el, { ...at, clientX: 100 + by, clientY: 100 })
  fireEvent.pointerUp(el, { ...at, clientX: 100 + by, clientY: 100 })
}

function setup() {
  const player = stillPlayer()
  render(<EditorView manifest={hkManifest} player={player} />)
  return { player, loupe: loupeOf(player, hkManifest) }
}

describe("the loupe on a fine pointer", () => {
  beforeEach(() => pointer(true))
  afterEach(() => {
    motion()
    vi.restoreAllMocks()
  })

  it("toggles from the loupe key, named by where it stands and its zoom", () => {
    setup()
    expect(key()).toHaveAttribute("aria-pressed", "false")
    fireEvent.click(key())
    expect(key()).toHaveAttribute("aria-pressed", "true")
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 50% down, 2.5 times")
    fireEvent.click(key())
    expect(key()).toHaveAttribute("aria-pressed", "false")
    expect(magnifier()).toBeNull()
  })

  it("moves focus to the loupe on L and keeps the arrows from the frame-step shortcuts", () => {
    const { player } = setup()
    const send = vi.spyOn(player, "send")
    const right = (el: Element, shiftKey = false) => {
      fireEvent.keyDown(el, { key: "ArrowRight", code: "ArrowRight", shiftKey })
      fireEvent.keyUp(el, { key: "ArrowRight", code: "ArrowRight", shiftKey })
    }
    fireEvent.keyDown(document.body, { key: "l", code: "KeyL" })
    expect(magnifier()).toHaveFocus()
    right(magnifier()!)
    right(magnifier()!, true)
    expect(send, "no frame step from the loupe's arrows").not.toHaveBeenCalled()
    expect(magnifier()).toHaveAccessibleName("Magnifier at 61% across, 50% down, 2.5 times")
    right(document.body)
    expect(send, "the same key off the loupe steps a frame").toHaveBeenCalledWith({ type: "STEP", dir: 1 })
  })

  it("zooms on + and -, resizes on [ and ], and on Esc hides and gives focus back to the key", () => {
    const { loupe } = setup()
    fireEvent.keyDown(document.body, { key: "l", code: "KeyL" })
    fireEvent.keyDown(magnifier()!, { key: "+", code: "Equal", shiftKey: true })
    expect(magnifier()).toHaveAccessibleName(/3\.1 times$/)
    fireEvent.keyDown(magnifier()!, { key: "]", code: "BracketRight" })
    expect(loupe.state()).toMatchObject({ area: { r: 0.18 } })
    fireEvent.keyDown(magnifier()!, { key: "Escape", code: "Escape" })
    expect(magnifier()).toBeNull()
    expect(key()).toHaveFocus()
  })

  it("lends itself to a note's area and hands back what the user had", () => {
    const { loupe } = setup()
    act(() => loupe.note("n003", { x: 0.5, y: 0.35, r: 0.16, zoom: 2.5 }))
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 35% down, 2.5 times")
    act(() => loupe.clearNote())
    motion()
    expect(magnifier()).toBeNull()
    expect(loupe.presented()).toBeNull()

    fireEvent.click(key())
    act(() => loupe.note("n008", { x: 0.3, y: 0.6, r: 0.2, zoom: 3 }))
    expect(magnifier()).toHaveAccessibleName("Magnifier at 30% across, 60% down, 3 times")
    fireEvent.keyDown(magnifier()!, { key: "Escape", code: "Escape" })
    motion()
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 50% down, 2.5 times")
    expect(loupe.presented()).toMatchObject({ x: 0.5, y: 0.5, scale: 1, opacity: 1 })
  })

  it("comes back to full size when the key is pressed again on the frame its scale-out would end", () => {
    const { loupe } = setup()
    fireEvent.click(key())
    motion()
    fireEvent.click(key())
    motion(0.5)
    fireEvent.click(key())
    motion()
    expect(key()).toHaveAttribute("aria-pressed", "true")
    expect(loupe.presented()).toMatchObject({ scale: 1, opacity: 1 })
  })

  it("scales a note's loupe back in when it arrives in the same frame as the user's loupe hides", () => {
    const { loupe } = setup()
    fireEvent.click(key())
    motion()
    act(() => {
      loupe.send({ type: "HIDE" })
      loupe.note("n003", { x: 0.5, y: 0.35, r: 0.16, zoom: 2.5 })
    })
    motion()
    expect(loupe.presented()).toMatchObject({ x: 0.5, y: 0.35, scale: 1, opacity: 1 })
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 35% down, 2.5 times")
  })

  // LP14
  it("hides on a click on it, turning the key off, while a press that moves 4 px is a drag", () => {
    const { loupe } = setup()
    fireEvent.click(key())
    press(magnifier()!, 4)
    expect(key(), "a 4 px move drags").toHaveAttribute("aria-pressed", "true")
    expect(magnifier()).not.toBeNull()
    press(magnifier()!, 3)
    expect(key()).toHaveAttribute("aria-pressed", "false")
    expect(loupe.state()).toMatchObject({ tag: "hidden" })
    motion()
    expect(magnifier()).toBeNull()
    expect(document.querySelectorAll("[inert]")).toHaveLength(0)
  })

  it("ends hidden with nothing part-way when Esc lands halfway through a note's loupe scaling in", () => {
    const { loupe } = setup()
    act(() => loupe.note("n008", { x: 0.3, y: 0.6, r: 0.2, zoom: 3 }))
    motion(0.5)
    expect(loupe.presented()!.scale).toBeGreaterThan(0)
    fireEvent.keyDown(magnifier()!, { key: "Escape", code: "Escape" })
    motion()
    expect(loupe.presented()).toBeNull()
    expect(magnifier()).toBeNull()
    expect(document.querySelectorAll("[inert]")).toHaveLength(0)
  })
})

// PN4: a note with an area borrows the loupe once its scrub lands, and the two clear together.
describe("the loupe and the inspected note", () => {
  const area = { x: 0.5, y: 0.35, r: 0.16, zoom: 2.5 }
  const n003: Note = { N_Id: "n003", N_At: { round: round(11), pos: 0 }, N_Kind: "shown", N_Body: "n003", N_Area: area }
  const manifest: ViewManifest = { ...hkManifest, notes: [n003] }

  // Already paused on n003's anchor, so a tap on the note lands at once.
  function parked() {
    const at = msOf(hkTimeline, n003.N_At)
    const snapshot = { state: { tag: "paused", at }, at } as const
    const transport = new Set<(e: TransportEvent) => void>()
    const player: Player = {
      ...stillPlayer(),
      snapshot: () => snapshot,
      onTransport(fn) {
        transport.add(fn)
        return () => transport.delete(fn)
      },
    }
    // The loupe hears play before the inspector does, the order in which a borrowed loupe could hand back after LP11.
    const loupe = loupeOf(player, manifest)
    render(<EditorView manifest={manifest} player={player} />)
    const play = () => act(() => transport.forEach((fn) => fn({ type: "play", at, anchor: n003.N_At, rate: 1 })))
    return { inspector: inspectorOf(player, manifest), loupe, play }
  }

  beforeEach(() => pointer(true))
  afterEach(() => {
    motion()
    settingsStore().reset()
    vi.restoreAllMocks()
  })

  it("shows the note's area once its scrub lands, and Esc on the magnifier clears the inspection too", () => {
    const { inspector } = parked()
    act(() => inspector.tapNote(n003))
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 35% down, 2.5 times")
    fireEvent.keyDown(magnifier()!, { key: "Escape", code: "Escape" })
    motion()
    expect(magnifier()).toBeNull()
    expect(inspector.state()).toEqual({ tag: "none" })
  })

  it("hands the user's loupe back when the inspection clears, and ends the inspection when the key hides it", () => {
    const { inspector, loupe } = parked()
    fireEvent.click(key())
    act(() => inspector.tapNote(n003))
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 35% down, 2.5 times")
    act(() => inspector.escape())
    motion()
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 50% down, 2.5 times")

    act(() => inspector.tapNote(n003))
    expect(loupe.state()).toMatchObject({ by: { note: "n003" } })
    fireEvent.click(key())
    expect(magnifier()).toBeNull()
    expect(inspector.state()).toEqual({ tag: "none" })
  })

  it("ends the inspection and stays hidden after a click on the note's loupe, even over the user's own (LP14)", () => {
    const { inspector, loupe } = parked()
    fireEvent.click(key())
    act(() => inspector.tapNote(n003))
    press(magnifier()!, 0)
    motion()
    expect(magnifier()).toBeNull()
    expect(key()).toHaveAttribute("aria-pressed", "false")
    expect(inspector.state()).toEqual({ tag: "none" })
    expect(loupe.state()).toMatchObject({ tag: "hidden" })
  })

  it("on a touch screen a tap on the note's loupe ends the inspection too, though the stage holds the finger (ZM10)", () => {
    pointer(false)
    const { inspector, loupe } = parked()
    act(() => inspector.tapNote(n003))
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 35% down, 2.5 times")
    const finger = { pointerId: 1, button: 0, isPrimary: true, pointerType: "touch", clientX: 100, clientY: 100 }
    fireEvent.pointerDown(magnifier()!, finger)
    fireEvent.pointerUp(document.querySelector('[data-region="stage"]')!, finger)
    motion()
    expect(magnifier()).toBeNull()
    expect(inspector.state()).toEqual({ tag: "none" })
    expect(loupe.state()).toMatchObject({ tag: "hidden" })
  })

  it("with loupe.persist off, play takes the user's loupe even while a note has it on loan", () => {
    settingsStore().set("loupe.persist", false)
    const { inspector, play } = parked()
    fireEvent.click(key())
    act(() => inspector.tapNote(n003))
    play()
    motion()
    expect(magnifier()).toBeNull()
    expect(inspector.state()).toEqual({ tag: "none" })
  })
})

// ZM10: the LOUPE toggle on phones and tablets shows a fixed loupe at the centre of the image.
describe("the loupe on a touch screen", () => {
  beforeEach(() => pointer(false))
  afterEach(() => {
    motion()
    vi.restoreAllMocks()
  })

  const stage = () => document.querySelector('[data-region="stage"]')!
  const touch = (type: "pointerDown" | "pointerUp", pointerId: number, clientX: number) =>
    fireEvent[type](stage(), { pointerId, pointerType: "touch", clientX, clientY: 0, isPrimary: pointerId === 1 })

  it("toggles from the loupe key at the image's centre, and does not drag", () => {
    setup()
    fireEvent.click(key())
    expect(key()).toHaveAttribute("aria-pressed", "true")
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 50% down, 2.5 times")
    expect(magnifier()).not.toHaveAttribute("data-draggable")
    fireEvent.click(key())
    expect(magnifier()).toBeNull()
  })

  it("goes when a pinch starts on the stage, and the key turns off", () => {
    setup()
    fireEvent.click(key())
    touch("pointerDown", 1, 10)
    touch("pointerDown", 2, 30)
    expect(key()).toHaveAttribute("aria-pressed", "false")
    touch("pointerUp", 1, 10)
    touch("pointerUp", 2, 30)
  })

  it("still shows a note's loupe, which a pinch dismisses too", () => {
    const { loupe } = setup()
    act(() => loupe.note("n003", { x: 0.5, y: 0.35, r: 0.16, zoom: 2.5 }))
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 35% down, 2.5 times")
    touch("pointerDown", 1, 10)
    touch("pointerDown", 2, 30)
    expect(loupe.state().tag).toBe("hidden")
    touch("pointerUp", 1, 10)
    touch("pointerUp", 2, 30)
  })

  it("goes at a tap on it, and the key turns off (LP14)", () => {
    setup()
    fireEvent.click(key())
    press(magnifier()!, 0, "touch")
    motion()
    expect(magnifier()).toBeNull()
    expect(key()).toHaveAttribute("aria-pressed", "false")
  })
})

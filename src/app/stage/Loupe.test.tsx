import { act, fireEvent, render, screen } from "@testing-library/react"
import { gsap } from "gsap"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Player } from "@/engine/player"
import { hkManifest } from "@/model/fixtures"
import { ms } from "@/model/types"
import { EditorView } from "../Editor"
import { loupeOf } from "../loupe"

const held = { state: { tag: "paused", at: ms(0) }, at: ms(0) } as const
const stillPlayer = (): Player => ({
  mount: () => () => {},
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

describe("the loupe on a touch screen", () => {
  beforeEach(() => pointer(false))
  afterEach(() => vi.restoreAllMocks())

  it("has no key, but still shows a note's loupe", () => {
    const { loupe } = setup()
    expect(screen.queryByRole("button", { name: "Loupe" })).toBeNull()
    act(() => loupe.note("n003", { x: 0.5, y: 0.35, r: 0.16, zoom: 2.5 }))
    expect(magnifier()).toHaveAccessibleName("Magnifier at 50% across, 35% down, 2.5 times")
  })
})

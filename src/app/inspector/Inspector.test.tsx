import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { Player } from "@/engine/player"
import { hkManifest, hkTimeline } from "@/model/fixtures"
import { startOf } from "@/model/timeline"
import { ms, round, type Note, type StatEvent, type ViewManifest } from "@/model/types"
import { EditorView } from "../Editor"

const note = (id: string, r: number, kind: string, body: string, area?: Note["N_Area"]): Note => ({
  N_Id: id,
  N_At: { round: round(r), pos: 0 },
  N_Kind: kind,
  N_Body: body,
  ...(area ? { N_Area: area } : {}),
})
const ev = (label: string, r: number): StatEvent => ({ S_Label: label, S_At: { round: round(r), pos: 0 }, S_Box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, S_Src: "hand" })

// Hand-counted at R11: neon 2 on the frame and 2 so far, lion 0 on the frame and 1 so far.
const R11 = startOf(hkTimeline, round(11))
const manifest: ViewManifest = {
  ...hkManifest,
  noteKinds: [
    { K_Id: "shown", K_Label: "Shown", K_Color: "#30a46c" },
    { K_Id: "absent", K_Label: "Absent", K_Color: "#f76b15" },
  ],
  notes: [note("n001", 1, "shown", "Harbour skyline\nsecond line"), note("n002", 11, "absent", "No lion dance yet", { x: 0.5, y: 0.5, r: 0.2, zoom: 2 })],
  statLabels: [
    { L_Id: "neon", L_Name: "Neon 招牌", L_Kind: "count", L_Src: "hand", L_Color: "#d6409f" },
    { L_Id: "lion", L_Name: "Lion dance", L_Kind: "count", L_Src: "hand", L_Color: "#30a46c" },
    { L_Id: "rain", L_Name: "Rain", L_Kind: "tag", L_Src: "hand", L_Color: "#3e63dd" },
  ],
  stats: [ev("lion", 3), ev("neon", 11), ev("neon", 11), ev("neon", 12), ev("rain", 11)],
}

function heldAt(at: number) {
  const snap = { state: { tag: "paused", at: ms(at) }, at: ms(at) } as const
  const player: Player = { mount: () => () => {}, timeline: () => hkTimeline, send: vi.fn(), snapshot: () => snap, subscribe: () => () => {}, onTransport: () => () => {} }
  return player
}

const panel = () => within(screen.getByRole("tabpanel"))

describe("the Notes panel", () => {
  it("lists each note as a button with its timecode, its kind in words, its first body line and a mark when it has an area", () => {
    render(<EditorView manifest={manifest} player={heldAt(0)} />)
    const rows = panel().getAllByRole("button")
    expect(rows.map((r) => r.textContent)).toEqual(["R01 · 0:00.0ShownHarbour skyline", "R11 · 0:10.0AbsentNo lion dance yet"])
    expect(rows[0]!.querySelector('[data-part="note-area"]'), "n001 has no area").toBeNull()
    expect(rows[1]!.querySelector('[data-part="note-area"]'), "n002 has an area").not.toBeNull()
  })

  it("marks the note at the playhead as current", () => {
    render(<EditorView manifest={manifest} player={heldAt(R11 + 500)} />)
    expect(panel().getByRole("button", { current: true })).toHaveTextContent("No lion dance yet")
  })

  it("seeks to a note's anchor when its row is tapped", () => {
    const player = heldAt(0)
    render(<EditorView manifest={manifest} player={player} />)
    fireEvent.click(panel().getByRole("button", { name: /No lion dance yet/ }))
    expect(player.send).toHaveBeenCalledWith({ type: "TAP", to: 11, pos: 0 })
  })
})

describe("the Stats panel", () => {
  const openStats = () => fireEvent.click(screen.getByRole("tab", { name: "Stats" }))

  it("shows every count label with its count on the frame at the playhead and its running total, and no tag labels", () => {
    render(<EditorView manifest={manifest} player={heldAt(R11)} />)
    openStats()
    const rows = panel().getAllByRole("button")
    expect(rows.map((r) => [r.dataset.label, r.dataset.count, r.dataset.total])).toEqual([
      ["neon", "2", "2"],
      ["lion", "0", "1"],
    ])
    expect(rows[0]).toHaveAccessibleName(/Neon 招牌, 2 on this frame, 2 so far/)
  })

  it("presses a row to mark its boxes, and says so in the row when the frame has none", () => {
    render(<EditorView manifest={manifest} player={heldAt(R11)} />)
    openStats()
    const lion = panel().getByRole("button", { name: /Lion dance/ })
    fireEvent.click(lion)
    expect(lion).toHaveAttribute("aria-pressed", "true")
    expect(lion).toHaveTextContent("No boxes on this frame")
    fireEvent.click(lion)
    expect(lion).toHaveAttribute("aria-pressed", "false")
  })
})

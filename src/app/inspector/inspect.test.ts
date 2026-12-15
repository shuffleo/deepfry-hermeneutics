import { describe, expect, it } from "vitest"
import type { Clock } from "@/engine/clock"
import { createPlayer } from "@/engine/engine"
import type { PlayerInput } from "@/engine/player"
import { hkManifest } from "@/model/fixtures"
import { msOf, startOf } from "@/model/timeline"
import { round, type Note, type ViewManifest } from "@/model/types"
import { createSettingsStore } from "@/settings/store"
import { createInspector } from "./inspect"

const note = (id: string, r: number, area?: Note["N_Area"], pos = 0): Note => ({
  N_Id: id,
  N_At: { round: round(r), pos },
  N_Kind: "shown",
  N_Body: id,
  ...(area ? { N_Area: area } : {}),
})
const area = { x: 0.5, y: 0.35, r: 0.16, zoom: 2.5 }
const manifest: ViewManifest = { ...hkManifest, notes: [note("n001", 1), note("n003", 11, area), note("n004", 16), note("n009", 41, area, 0.5)] }
const [plain, withArea, , between] = manifest.notes as [Note, Note, Note, Note]

function setup({ reducedMotion = false } = {}) {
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
      t = Math.min(end, t + 1000 / 60)
      const run = queued
      queued = []
      for (const fn of run) fn(t)
    }
  }
  const player = createPlayer(manifest, { clock, settings: createSettingsStore({ devmode: false }), reducedMotion: () => reducedMotion })
  const sent: PlayerInput[] = []
  const send = player.send
  player.send = (e) => {
    sent.push(e)
    send(e)
  }
  return { player, advance, sent, inspector: createInspector(player, manifest) }
}

describe("the inspector's Inspect", () => {
  it("seeks to a tapped note's anchor and shows its area as the seek lands, at once (PN3)", () => {
    const { player, sent, inspector } = setup()
    inspector.tapNote(withArea)
    expect(sent).toEqual([{ type: "TAP", to: 11, pos: 0 }])
    expect(inspector.state()).toEqual({ tag: "note", id: "n003" })
    expect(player.snapshot().state).toEqual({ tag: "paused", at: startOf(player.timeline(), round(11)) })
    expect(inspector.shownNote()).toEqual({ id: "n003", area })
  })

  it("lands a note stamped between frames on its exact anchor", () => {
    const { player, advance, sent, inspector } = setup()
    inspector.tapNote(between)
    expect(sent).toEqual([{ type: "TAP", to: 41, pos: 0.5 }])
    advance(1000)
    expect(player.snapshot().at).toBe(msOf(player.timeline(), between.N_At))
    expect(inspector.shownNote()?.id).toBe("n009")
  })

  it("clears a note's inspection when the playhead leaves its anchor, on play, and on Esc", () => {
    const left = setup()
    left.inspector.tapNote(withArea)
    left.advance(1000)
    left.player.send({ type: "STEP", dir: 1 })
    left.advance(1000)
    expect(left.inspector.state()).toEqual({ tag: "none" })

    const played = setup()
    played.inspector.tapNote(withArea)
    played.advance(1000)
    played.player.send({ type: "PLAY" })
    expect(played.inspector.state()).toEqual({ tag: "none" })
    expect(played.inspector.shownNote()).toBeNull()

    const escaped = setup()
    escaped.inspector.tapNote(withArea)
    escaped.advance(1000)
    escaped.inspector.escape()
    expect(escaped.inspector.state()).toEqual({ tag: "none" })
  })

  it("never shows a note's area when its scrub lands into playback", () => {
    const { player, advance, inspector } = setup()
    player.send({ type: "PLAY" })
    advance(500)
    inspector.tapNote(withArea)
    advance(1000)
    expect(player.snapshot().state.tag).toBe("playing")
    expect(inspector.state()).toEqual({ tag: "none" })
  })

  it("shows the area at once under reduced motion, where the tap cuts", () => {
    const { inspector } = setup({ reducedMotion: true })
    inspector.tapNote(withArea)
    expect(inspector.shownNote()).toEqual({ id: "n003", area })
  })

  it("scrubs to a note with no area and clears any other inspection", () => {
    const { sent, inspector } = setup()
    inspector.tapStat("neon-sign")
    inspector.tapNote(plain)
    expect(sent).toEqual([{ type: "TAP", to: 1, pos: 0 }])
    expect(inspector.state()).toEqual({ tag: "none" })
  })

  it("moves a stat inspection to another row, clears it on a second tap, on play and on Esc", () => {
    const { player, inspector } = setup()
    inspector.tapStat("neon-sign")
    expect(inspector.state()).toEqual({ tag: "stat", label: "neon-sign" })
    inspector.tapStat("lion-dance")
    expect(inspector.state()).toEqual({ tag: "stat", label: "lion-dance" })
    inspector.tapStat("lion-dance")
    expect(inspector.state()).toEqual({ tag: "none" })

    inspector.tapStat("neon-sign")
    player.send({ type: "PLAY" })
    expect(inspector.state()).toEqual({ tag: "none" })
    player.send({ type: "PAUSE" })

    inspector.tapStat("neon-sign")
    inspector.escape()
    expect(inspector.state()).toEqual({ tag: "none" })
  })

  it("keeps a stat inspection through steps and scrubs, so its boxes follow the playhead", () => {
    const { player, advance, inspector } = setup()
    inspector.tapStat("neon-sign")
    player.send({ type: "STEP", dir: 1 })
    advance(1000)
    player.send({ type: "TAP", to: round(20) })
    advance(1000)
    expect(inspector.state()).toEqual({ tag: "stat", label: "neon-sign" })
  })

  it("tells subscribers about each change, and only then", () => {
    const { inspector } = setup()
    let calls = 0
    inspector.subscribe(() => calls++)
    inspector.tapStat("neon-sign")
    inspector.escape()
    inspector.escape()
    expect(calls).toBe(2)
  })
})

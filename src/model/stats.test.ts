import { describe, expect, it } from "vitest"
import { activeNote } from "./notes"
import { boxedRound, boxesAt, seriesOf, tally } from "./stats"
import { buildTimeline } from "./timeline"
import { ms, round, type Note, type StatEvent } from "./types"

const on = (r: number) => ({ round: round(r), pos: 0 })
const ev = (label: string, r: number, box?: StatEvent["S_Box"]): StatEvent => ({ S_Label: label, S_At: on(r), S_Box: box, S_Src: "hand" })

// Hand-counted: neon 2 on R01, 1 on R03, 3 on R04; lion 1 on R02, 1 on R05.
const stats: StatEvent[] = [
  ev("neon", 1, { x: 0.1, y: 0.1, w: 0.2, h: 0.1 }),
  ev("neon", 1, { x: 0.5, y: 0.5, w: 0.1, h: 0.1 }),
  ev("lion", 2),
  ev("neon", 3),
  ev("neon", 4),
  ev("neon", 4),
  ev("neon", 4),
  ev("lion", 5),
]

describe("tally", () => {
  it("counts the frame at the playhead and the running total up to it", () => {
    const t = tally(stats, round(3))
    expect(t.get("neon")).toEqual({ count: 1, total: 3 })
    expect(t.get("lion")).toEqual({ count: 0, total: 1 })
  })

  it("ignores everything after the round", () => {
    expect(tally(stats, round(1)).get("lion")).toBeUndefined()
    expect(tally(stats, round(5)).get("neon")).toEqual({ count: 0, total: 6 })
  })
})

describe("seriesOf", () => {
  it("gives one count per round", () => {
    expect(seriesOf(stats, "neon", 5)).toEqual([2, 0, 1, 3, 0])
    expect(seriesOf(stats, "lion", 5)).toEqual([0, 1, 0, 0, 1])
    expect(seriesOf(stats, "missing", 5)).toEqual([0, 0, 0, 0, 0])
  })

  it("drops events under the confidence floor", () => {
    const tags = [{ ...ev("bus", 1), S_Conf: 0.3 }, { ...ev("bus", 1), S_Conf: 0.9 }]
    expect(seriesOf(tags, "bus", 2, 0.4)).toEqual([1, 0])
  })
})

describe("boxesAt", () => {
  it("returns the boxes for one label on one frame", () => {
    expect(boxesAt(stats, "neon", round(1))).toEqual([
      { x: 0.1, y: 0.1, w: 0.2, h: 0.1 },
      { x: 0.5, y: 0.5, w: 0.1, h: 0.1 },
    ])
    expect(boxesAt(stats, "neon", round(3))).toEqual([])
  })
})

describe("activeNote", () => {
  const tl = buildTimeline(5, 2000)
  const note = (id: string, r: number, pos = 0): Note => ({ N_Id: id, N_At: { round: round(r), pos }, N_Kind: "shown", N_Body: id })
  const notes = [note("a", 2), note("b", 2, 0.5), note("c", 4)]

  it("is empty before the first note", () => {
    expect(activeNote(notes, tl, ms(1999))).toBeNull()
  })

  it("switches exactly at each anchor and holds between them", () => {
    expect(activeNote(notes, tl, ms(2000))?.N_Id).toBe("a")
    expect(activeNote(notes, tl, ms(2999))?.N_Id).toBe("a")
    expect(activeNote(notes, tl, ms(3000))?.N_Id).toBe("b")
    expect(activeNote(notes, tl, ms(5999))?.N_Id).toBe("b")
    expect(activeNote(notes, tl, ms(6000))?.N_Id).toBe("c")
    expect(activeNote(notes, tl, tl.total)?.N_Id).toBe("c")
  })

  it("does not depend on the order notes are stored in", () => {
    expect(activeNote([...notes].reverse(), tl, ms(3500))?.N_Id).toBe("b")
  })
})

// Leo: Space, then BBOX, showed nothing, playing or paused, as the playhead stands exactly on a frame only for an
// instant of play and a pause stops it where it is.
describe("boxedRound: the frame the stage shows whole", () => {
  const tl = buildTimeline(5, 1000)
  const FADE = 150

  it("playing, draws the frame under the playhead once its crossfade has run, and none during it", () => {
    expect(boxedRound(tl, "playing", ms(2000), FADE)).toBe(0)
    expect(boxedRound(tl, "playing", ms(2149), FADE)).toBe(0)
    expect(boxedRound(tl, "playing", ms(2150), FADE)).toBe(3)
    expect(boxedRound(tl, "playing", ms(2999), FADE)).toBe(3)
    expect(boxedRound(tl, "playing", ms(3000), 0), "a cut shows it at once").toBe(4)
  })

  it("paused anywhere, draws the frame under the playhead; ended, the last", () => {
    expect(boxedRound(tl, "paused", ms(2000), FADE)).toBe(3)
    expect(boxedRound(tl, "paused", ms(2400), FADE)).toBe(3)
    expect(boxedRound(tl, "ended", ms(4000), FADE)).toBe(5)
  })

  it("while a scrub, settle or shuttle carries the playhead, draws only a frame it stands on", () => {
    for (const tag of ["scrubbing", "settling", "shuttling"] as const) {
      expect(boxedRound(tl, tag, ms(2500), FADE), tag).toBe(0)
      expect(boxedRound(tl, tag, ms(3000), FADE), tag).toBe(4)
    }
    expect(boxedRound(tl, "loading", ms(0), FADE)).toBe(0)
  })
})

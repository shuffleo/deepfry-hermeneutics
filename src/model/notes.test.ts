import { describe, expect, it } from "vitest"
import { hkTimeline } from "./fixtures.ts"
import { findingOrder, findingsAt } from "./notes.ts"
import { msOf } from "./timeline.ts"
import { round, type Anchor, type Ms, type Note } from "./types.ts"

const at = (r: number, pos = 0): Anchor => ({ round: round(r), pos })
const finding = (id: string, a: Anchor): Note => ({ N_Id: id, N_At: a, N_Kind: "shown", N_Body: id })
const ms = (a: Anchor) => msOf(hkTimeline, a)

// Listed out of order, with two on frame 2, one between 12 and 13 and four on frame 34, as Leo's Figma has them.
const notes = [
  finding("b", at(2)),
  finding("a", at(1)),
  finding("c", at(2)),
  finding("e", at(34)),
  finding("d", at(12, 0.5)),
  finding("f", at(34)),
  finding("g", at(34)),
  finding("h", at(34)),
]

describe("findingOrder", () => {
  it("sorts by anchor, keeping the listed order within an anchor", () => {
    expect(findingOrder(notes).map((n) => n.N_Id)).toEqual(["a", "b", "c", "d", "e", "f", "g", "h"])
  })
})

describe("findingsAt", () => {
  it("is empty before the first finding", () => {
    expect(findingsAt(notes.slice(0, 1), hkTimeline, ms(at(1)))).toEqual([])
  })

  it("holds every finding on the frame the playhead has reached", () => {
    const ids = (t: Ms) => findingsAt(notes, hkTimeline, t).map((n) => n.N_Id)
    expect(ids(ms(at(1)))).toEqual(["a"])
    expect(ids(ms(at(2)))).toEqual(["b", "c"])
    expect(ids(ms(at(11)))).toEqual(["b", "c"])
    expect(ids(ms(at(12)))).toEqual(["b", "c"])
    expect(ids(ms(at(12, 0.5)))).toEqual(["d"])
    expect(ids(ms(at(33)))).toEqual(["d"])
    expect(ids(ms(at(34)))).toEqual(["e", "f", "g", "h"])
    expect(ids(ms(at(50)))).toEqual(["e", "f", "g", "h"])
  })
})

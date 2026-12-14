import { describe, expect, it } from "vitest"
import { linePath, markerAt } from "./chart.ts"
import { round } from "./types.ts"

describe("the measure's line", () => {
  it("spans the box from the first round to the last, low values at the bottom", () => {
    expect(linePath([0, 5, 10], 100, 50)).toBe("M0,50L50,25L100,0")
  })

  it("scales between the series' own lowest and highest values", () => {
    expect(linePath([2, 4, 3], 10, 10)).toBe("M0,10L5,0L10,5")
  })

  it("draws a flat series along the middle", () => {
    expect(linePath([3, 3, 3, 3], 30, 20)).toBe("M0,10L10,10L20,10L30,10")
  })

  it("draws nothing without at least two rounds", () => {
    expect(linePath([], 100, 50)).toBe("")
    expect(linePath([7], 100, 50)).toBe("")
  })
})

describe("the playhead marker", () => {
  it("sits at the playhead's share of the line, between frames too", () => {
    expect(markerAt({ round: round(1), pos: 0 }, 50)).toBe(0)
    expect(markerAt({ round: round(50), pos: 0 }, 50)).toBe(1)
    expect(markerAt({ round: round(25), pos: 0.5 }, 50)).toBeCloseTo(24.5 / 49)
  })
})

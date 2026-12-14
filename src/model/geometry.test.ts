import { describe, expect, it } from "vitest"
import { cubicBezier } from "./ease"
import { FIT, frameToStage, stageToFrame } from "./geometry"

const rect = { x: 100, y: 50, w: 400, h: 300 }

describe("frameToStage", () => {
  it("maps frame shares onto the drawn rectangle at fit", () => {
    expect(frameToStage({ x: 0, y: 0 }, rect, FIT)).toEqual({ x: 100, y: 50 })
    expect(frameToStage({ x: 1, y: 1 }, rect, FIT)).toEqual({ x: 500, y: 350 })
    expect(frameToStage({ x: 0.25, y: 0.5 }, rect, FIT)).toEqual({ x: 200, y: 200 })
  })

  it("scales about the centre of the view and pans in frame units", () => {
    const view = { scale: 2, x: 0.1, y: 0 }
    expect(frameToStage({ x: 0.6, y: 0.5 }, rect, view)).toEqual({ x: 300, y: 200 })
    expect(frameToStage({ x: 0.7, y: 0.5 }, rect, view)).toEqual({ x: 380, y: 200 })
  })

  it("round-trips through stageToFrame", () => {
    const view = { scale: 3.5, x: -0.2, y: 0.15 }
    for (const p of [{ x: 0, y: 0 }, { x: 0.3, y: 0.8 }, { x: 1, y: 0.5 }]) {
      const back = stageToFrame(frameToStage(p, rect, view), rect, view)
      expect(back.x).toBeCloseTo(p.x, 10)
      expect(back.y).toBeCloseTo(p.y, 10)
    }
  })
})

describe("cubicBezier", () => {
  it("hits both ends and follows the linear curve", () => {
    const linear = cubicBezier([0, 0, 1, 1])
    expect(linear(0)).toBe(0)
    expect(linear(1)).toBe(1)
    expect(linear(0.3)).toBeCloseTo(0.3, 5)
  })

  it("is symmetric for the in-out curve", () => {
    const io = cubicBezier([0.45, 0, 0.55, 1])
    expect(io(0.5)).toBeCloseTo(0.5, 5)
    expect(io(0.25) + io(0.75)).toBeCloseTo(1, 5)
    expect(io(0.1)).toBeLessThan(0.1)
  })
})

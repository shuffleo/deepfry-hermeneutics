import { describe, expect, it } from "vitest"
import { FIT, STAGE_ASPECT, frameToStage, stageCover, stageToFrame } from "./geometry"

describe("the fixed three-to-four hardware screen", () => {
  const screen = { x: 15, y: 20, w: 600, h: 800 }
  it("locks the screen to 3:4 and fills it without stretching across all current channels", () => {
    expect(STAGE_ASPECT).toEqual({ w: 3, h: 4 })
    for (const [w, h] of [[896, 1200], [1792, 2400], [1536, 2048], [1086, 1448], [1776, 2368]]) {
      const c = stageCover({ V_AspectW: w!, V_AspectH: h! })
      expect(Math.min(c.x, c.y)).toBe(1)
      expect(screen.w * c.x / w!).toBeCloseTo(screen.h * c.y / h!, 10)
    }
  })
  it("crops Nano Banana equally at the top and bottom, not at either side", () => {
    const c = stageCover({ V_AspectW: 56, V_AspectH: 75 })
    expect(c.x).toBe(1)
    expect(c.y).toBeCloseTo(225 / 224, 12)
    const a = frameToStage({ x: 0, y: 0 }, screen, FIT, c)
    const b = frameToStage({ x: 1, y: 1 }, screen, FIT, c)
    expect(a.x).toBe(screen.x)
    expect(b.x).toBe(screen.x + screen.w)
    expect(screen.y - a.y).toBeCloseTo((b.y - screen.y - screen.h), 10)
    expect(screen.y - a.y).toBeCloseTo(800 / 448, 10)
  })
  it("maps native bbox and lens positions through the same reversible cover and touch zoom", () => {
    const c = stageCover({ V_AspectW: 56, V_AspectH: 75 })
    const view = { scale: 2.4, x: -0.13, y: 0.16 }
    for (const p of [{ x: 0.23, y: 0.81 }, { x: 0.5, y: 0.5 }, { x: 0.98, y: 0.02 }]) {
      const projected = frameToStage(p, screen, view, c)
      const restored = stageToFrame(projected, screen, view, c)
      expect(restored.x).toBeCloseTo(p.x, 12)
      expect(restored.y).toBeCloseTo(p.y, 12)
    }
    const top = stageToFrame({ x: 315, y: 20 }, screen, FIT, c)
    expect(top.y).toBeCloseTo(1 / 450, 10)
  })
})

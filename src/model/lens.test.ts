import { describe, expect, it } from "vitest"
import { frameToStage, FIT } from "./geometry"
import { frameToLens, lensToFrame, magnification, type Lens } from "./lens"

// The desktop stage at 1440 × 900: a 56:75 frame drawn 448 px across.
const frame = { x: 0, y: 0, w: 448, h: 600 }
const px = (p: { x: number; y: number }) => frameToStage(p, frame, FIT)
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

describe("magnification", () => {
  it("is the zoom at the centre and 1 at the rim, following magnify-3d's exponent", () => {
    expect(magnification(0, 2.5, 35)).toBe(2.5)
    expect(magnification(1, 2.5, 35)).toBe(1)
    expect(magnification(0.5, 3, 1)).toBeCloseTo(2, 10)
    expect(magnification(0.8, 2.5, 35)).toBeCloseTo(2.5, 2)
    expect(magnification(0.8, 2.5, 2)).toBeLessThan(magnification(0.8, 2.5, 35))
  })
})

describe("lens math", () => {
  const lens = (zoom: number, exp: number): Lens => ({ x: 0.42, y: 0.6, r: 0.16, zoom, exp })

  it("shows the frame point under its centre at its centre, and the frame offset divided by the zoom near it", () => {
    const l = lens(2.5, 35)
    const c = px(l)
    expect(dist(px(lensToFrame(c, l, frame)), c)).toBeLessThan(1e-9)
    const near = { x: c.x + 20, y: c.y - 10 }
    const shown = px(lensToFrame(near, l, frame))
    expect(shown.x - c.x).toBeCloseTo(20 / 2.5, 3)
    expect(shown.y - c.y).toBeCloseTo(-10 / 2.5, 3)
  })

  it("leaves points outside the lens where they are", () => {
    const l = lens(4, 35)
    const outside = { x: px(l).x + l.r * frame.w + 1, y: px(l).y }
    expect(dist(px(lensToFrame(outside, l, frame)), outside)).toBeLessThan(1e-9)
    expect(frameToLens({ x: 0.95, y: 0.05 }, l, frame)).toBeNull()
  })

  it.each([1, 1.5, 2.5, 4, 8])("maps stage to frame and back within 0.5 px at %s×", (zoom) => {
    for (const exp of [1, 8, 35, 100]) {
      const l = lens(zoom, exp)
      const c = px(l)
      const R = l.r * frame.w
      for (let i = 0; i <= 12; i++) {
        for (let k = 0; k < 16; k++) {
          const d = (R * i) / 12
          const a = (Math.PI * 2 * k) / 16
          const p = { x: c.x + d * Math.cos(a), y: c.y + d * Math.sin(a) }
          const back = frameToLens(lensToFrame(p, l, frame), l, frame)
          expect(back, `zoom ${zoom}, exp ${exp}, ${d.toFixed(1)} px out`).not.toBeNull()
          expect(dist(back!, p), `zoom ${zoom}, exp ${exp}, ${d.toFixed(1)} px out`).toBeLessThanOrEqual(0.5)
        }
      }
    }
  })
})

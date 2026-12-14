import { describe, expect, it } from "vitest"
import { FIT, frameToStage, stageToFrame, type Point, type View2D } from "@/model/geometry"
import { DEFAULTS } from "@/settings/file"
import {
  banded,
  doubleTapTarget,
  isDoubleTap,
  lift,
  motionAt,
  moveTo,
  press,
  release,
  rubberband,
  touchStart,
  tween,
  velocityOf,
  viewOf,
  type Finger,
  type Motion,
  type Touch,
  type ZoomConfig,
} from "./view2d"

// ZM2, ZM3, ZM4 and ZM9 at their registry defaults.
const CFG: ZoomConfig = {
  max: DEFAULTS["zoom.max"],
  rubber: DEFAULTS["zoom.rubber"],
  decel: DEFAULTS["zoom.decel"],
  doubleTap: DEFAULTS["zoom.doubleTap"],
}
const SIZE = { w: 400, h: 300 }
const RECT = { x: 0, y: 0, ...SIZE }

const at = (id: number, x: number, y: number): Finger => ({ id, x, y })
const under = (p: Point, view: View2D) => stageToFrame(p, RECT, view)
const onStage = (p: Point, view: View2D) => frameToStage(p, RECT, view)

function touch(view: View2D, ...fingers: Finger[]): Touch {
  let t = touchStart(view, SIZE, CFG)
  for (const f of fingers) t = press(t, f, SIZE, CFG)
  return t
}

function expectView(actual: View2D, expected: View2D, digits = 9) {
  expect(actual.scale).toBeCloseTo(expected.scale, digits)
  expect(actual.x).toBeCloseTo(expected.x, digits)
  expect(actual.y).toBeCloseTo(expected.y, digits)
}

// Runs a motion to its end, 60 Hz frame by frame, and returns every view on the way.
function run(m: Motion, limitMs = 20_000) {
  const views: View2D[] = []
  for (let t = 0; t <= limitMs; t += 1000 / 60) {
    const s = motionAt(m, t)
    views.push(s.view)
    if (s.done) return { views, end: s.view, ms: t }
  }
  throw new Error("the motion never settled")
}

describe("rubberband (ZM4)", () => {
  it("is Apple's curve, offset = (1 - 1 / (x × c / d + 1)) × d, with c 0.55", () => {
    expect(CFG.rubber).toBe(0.55)
    for (const x of [1, 10, 120, 400, 2000]) expect(rubberband(x, 400, 0.55)).toBeCloseTo((1 - 1 / ((x * 0.55) / 400 + 1)) * 400, 12)
    expect(rubberband(400, 400, 0.55)).toBeCloseTo(400 * (1 - 1 / 1.55), 12)
  })

  it("gives c times the pull at first, never reaches d, and mirrors below zero", () => {
    expect(rubberband(0.001, 400, 0.55) / 0.001).toBeCloseTo(0.55, 4)
    expect(rubberband(1e9, 400, 0.55)).toBeLessThan(400)
    expect(rubberband(0, 400, 0.55)).toBe(0)
    expect(rubberband(-120, 400, 0.55)).toBeCloseTo(-rubberband(120, 400, 0.55), 12)
  })
})

describe("a pinch", () => {
  it("scales with the distance between the fingers and keeps the point under them there", () => {
    let t = touch(FIT, at(1, 150, 100), at(2, 250, 100))
    const point = under({ x: 200, y: 100 }, FIT)
    t = moveTo(t, [at(1, 100, 100), at(2, 300, 100)], SIZE, CFG)
    const v = viewOf(t, SIZE, CFG)
    expect(v.scale).toBeCloseTo(2, 12)
    expect(onStage(point, v).x).toBeCloseTo(200, 9)
    expect(onStage(point, v).y).toBeCloseTo(100, 9)
  })

  it("pans with the fingers' midpoint while it scales, 1:1", () => {
    let t = touch(FIT, at(1, 150, 100), at(2, 250, 100))
    const point = under({ x: 200, y: 100 }, FIT)
    t = moveTo(t, [at(1, 140, 160), at(2, 340, 160)], SIZE, CFG)
    const v = viewOf(t, SIZE, CFG)
    expect(v.scale).toBeCloseTo(2, 12)
    expect(onStage(point, v).x).toBeCloseTo(240, 9)
    expect(onStage(point, v).y).toBeCloseTo(160, 9)
  })

  it("past zoom.max gives on the rubber band, and springs back to the cap on release", () => {
    let t = touch(FIT, at(1, 190, 150), at(2, 210, 150))
    t = moveTo(t, [at(1, 120, 150), at(2, 280, 150)], SIZE, CFG)
    const v = viewOf(t, SIZE, CFG)
    // Eight times the spread asks for 8x; the cap is 4x, and the 4x past it shows as (1 - 1 / (4 × 0.55 + 1)).
    expect(CFG.max).toBe(4)
    expect(v.scale).toBeCloseTo(4 + (1 - 1 / (4 * 0.55 + 1)), 9)
    const end = run(release(v, { x: 0, y: 0 }, { x: 200, y: 150 }, SIZE, CFG)!).end
    expect(end.scale).toBeCloseTo(4, 3)
    expect(Math.abs(end.x)).toBeLessThanOrEqual((1 - 1 / 4) / 2 + 1e-9)
  })

  it("below fit gives on the rubber band too, and springs back to fit, centred", () => {
    let t = touch(FIT, at(1, 100, 150), at(2, 300, 150))
    t = moveTo(t, [at(1, 150, 150), at(2, 250, 150)], SIZE, CFG)
    const v = viewOf(t, SIZE, CFG)
    expect(v.scale).toBeCloseTo(1 - (1 - 1 / (0.5 * 0.55 + 1)), 9)
    expectView(run(release(v, { x: 0, y: 0 }, { x: 200, y: 150 }, SIZE, CFG)!).end, FIT, 3)
  })
})

describe("one finger", () => {
  it("does nothing at fit (ZM6)", () => {
    let t = touch(FIT, at(1, 200, 150))
    t = moveTo(t, [at(1, 320, 60)], SIZE, CFG)
    expectView(viewOf(t, SIZE, CFG), FIT)
  })

  it("pans 1:1 while zoomed, keeping the point under it", () => {
    const zoomed = { scale: 2, x: 0, y: 0 }
    let t = touch(zoomed, at(1, 200, 150))
    const point = under({ x: 200, y: 150 }, zoomed)
    t = moveTo(t, [at(1, 250, 120)], SIZE, CFG)
    const v = viewOf(t, SIZE, CFG)
    expect(v.scale).toBe(2)
    expect(onStage(point, v).x).toBeCloseTo(250, 9)
    expect(onStage(point, v).y).toBeCloseTo(120, 9)
  })

  it("past a pan edge gives on the rubber band, measured on the stage's size on that axis", () => {
    const zoomed = { scale: 2, x: 0, y: 0 }
    let t = touch(zoomed, at(1, 100, 150))
    // The edge is a quarter of the frame away at 2x: 200 px of the 400 px stage. The finger goes 300 px.
    t = moveTo(t, [at(1, 400, 150)], SIZE, CFG)
    const v = viewOf(t, SIZE, CFG)
    const pastPx = rubberband(100, SIZE.w, CFG.rubber)
    expect(v.x).toBeCloseTo(-(0.25 + pastPx / (2 * SIZE.w)), 9)
    expect(v.y).toBeCloseTo(0, 12)
    const end = run(release(v, { x: 0, y: 0 }, null, SIZE, CFG)!).end
    expectView(end, { scale: 2, x: -0.25, y: 0 }, 3)
  })
})

describe("the hand-off and a third finger", () => {
  it("lifting one of two fingers hands the gesture to a one-finger pan without a jump", () => {
    let t = touch(FIT, at(1, 150, 150), at(2, 250, 150))
    t = moveTo(t, [at(1, 100, 150), at(2, 300, 150)], SIZE, CFG)
    const before = viewOf(t, SIZE, CFG)
    t = lift(t, 1, SIZE, CFG)
    expect(t.fingers.map((f) => f.id)).toEqual([2])
    expectView(viewOf(t, SIZE, CFG), before)
    const point = under({ x: 300, y: 150 }, before)
    t = moveTo(t, [at(2, 280, 140)], SIZE, CFG)
    const v = viewOf(t, SIZE, CFG)
    expect(v.scale).toBeCloseTo(before.scale, 12)
    expect(onStage(point, v).x).toBeCloseTo(280, 9)
    expect(onStage(point, v).y).toBeCloseTo(140, 9)
  })

  it("keeps a pinch past the cap continuous through the hand-off", () => {
    let t = touch(FIT, at(1, 190, 150), at(2, 210, 150))
    t = moveTo(t, [at(1, 100, 150), at(2, 300, 150)], SIZE, CFG)
    const before = viewOf(t, SIZE, CFG)
    expect(before.scale).toBeGreaterThan(CFG.max)
    expectView(viewOf(lift(t, 2, SIZE, CFG), SIZE, CFG), before)
  })

  it("ignores a third finger landing, moving and lifting", () => {
    let t = touch(FIT, at(1, 150, 150), at(2, 250, 150))
    t = moveTo(t, [at(1, 100, 150), at(2, 300, 150)], SIZE, CFG)
    const before = viewOf(t, SIZE, CFG)
    t = press(t, at(3, 50, 50), SIZE, CFG)
    expect(t.fingers.map((f) => f.id)).toEqual([1, 2])
    t = moveTo(t, [at(3, 390, 290)], SIZE, CFG)
    expectView(viewOf(t, SIZE, CFG), before)
    t = lift(t, 3, SIZE, CFG)
    expect(t.fingers.map((f) => f.id)).toEqual([1, 2])
    expectView(viewOf(t, SIZE, CFG), before)
  })

  it("a touch that lands mid spring-back picks the view up where it stands", () => {
    let t = touch(FIT, at(1, 190, 150), at(2, 210, 150))
    t = moveTo(t, [at(1, 100, 150), at(2, 300, 150)], SIZE, CFG)
    const m = release(viewOf(t, SIZE, CFG), { x: 0, y: 0 }, { x: 200, y: 150 }, SIZE, CFG)!
    const mid = motionAt(m, 60).view
    expect(mid.scale).toBeGreaterThan(CFG.max)
    expectView(viewOf(touch(mid, at(7, 200, 150)), SIZE, CFG), mid)
  })

  it("draws a raw view inside the limits as it is", () => {
    const inside = { scale: 3, x: 0.2, y: -0.1 }
    expect(banded(inside, SIZE, CFG)).toEqual(inside)
  })
})

describe("momentum (ZM9)", () => {
  const zoomed = { scale: 2, x: 0, y: 0 }

  it("coasts as far as Apple's projection from the release velocity, then stops", () => {
    // 0.2 px/ms to the right: Apple's projection, (v / 1000) × d / (1 - d) with v in px/s, is about 100 px.
    const v = 0.2
    const projected = ((v * 1000) / 1000) * (CFG.decel / (1 - CFG.decel))
    const { views, end } = run(release(zoomed, { x: v, y: 0 }, null, SIZE, CFG)!)
    expect(-(end.x - zoomed.x) * zoomed.scale * SIZE.w).toBeCloseTo(projected, -1)
    expect(Math.abs(-(end.x - zoomed.x) * zoomed.scale * SIZE.w - projected)).toBeLessThan(1)
    for (let i = 1; i < views.length; i++) expect(views[i]!.x).toBeLessThanOrEqual(views[i - 1]!.x + 1e-12)
    expect(end.scale).toBe(2)
    expect(end.y).toBeCloseTo(0, 12)
  })

  it("rubber-bands at an edge it coasts into and comes to rest on it", () => {
    const { views, end } = run(release(zoomed, { x: 1.5, y: 0 }, null, SIZE, CFG)!)
    expect(Math.min(...views.map((v) => v.x))).toBeLessThan(-0.25)
    expect(end.x).toBeCloseTo(-0.25, 3)
  })

  it("has nothing to do for a still release inside the limits, or for a flick at fit (ZM6)", () => {
    expect(release(zoomed, { x: 0, y: 0 }, null, SIZE, CFG)).toBeNull()
    expect(release(FIT, { x: 1.5, y: -0.8 }, { x: 100, y: 100 }, SIZE, CFG)).toBeNull()
  })

  it("reads the finger's velocity from its last moves, and none after it held still", () => {
    const samples = [
      { t: 0, x: 0, y: 0 },
      { t: 16, x: 8, y: 4 },
      { t: 32, x: 16, y: 8 },
      { t: 48, x: 24, y: 12 },
    ]
    const v = velocityOf(samples, 48)
    expect(v.x).toBeCloseTo(0.5, 9)
    expect(v.y).toBeCloseTo(0.25, 9)
    expect(velocityOf(samples, 48 + 200)).toEqual({ x: 0, y: 0 })
    expect(velocityOf([], 0)).toEqual({ x: 0, y: 0 })
  })
})

describe("the double tap (ZM3, ZM8)", () => {
  it("at fit zooms to zoom.doubleTap centred on the tap, within the pan limits", () => {
    expect(CFG.doubleTap).toBe(2.5)
    expectView(doubleTapTarget(FIT, { x: 100, y: 75 }, SIZE, CFG), { scale: 2.5, x: -0.25, y: -0.25 })
    // Near a corner the centre would leave the frame, so the view stops at its edges.
    expectView(doubleTapTarget(FIT, { x: 0, y: 300 }, SIZE, CFG), { scale: 2.5, x: -0.3, y: 0.3 })
  })

  it("when zoomed returns to fit", () => {
    expectView(doubleTapTarget({ scale: 3, x: 0.2, y: -0.1 }, { x: 10, y: 10 }, SIZE, CFG), FIT)
  })

  it("animates over zoom.animMs on zoom.ease from where the view stands, the tapped point moving one way", () => {
    const to = doubleTapTarget(FIT, { x: 100, y: 75 }, SIZE, CFG)
    const point = under({ x: 100, y: 75 }, FIT)
    const m = tween(FIT, to, point, DEFAULTS["zoom.animMs"], DEFAULTS["zoom.ease"])
    expectView(motionAt(m, 0).view, FIT)
    expect(motionAt(m, 0).done).toBe(false)
    const { views, end, ms } = run(m)
    expectView(end, to)
    expect(ms).toBeGreaterThanOrEqual(DEFAULTS["zoom.animMs"])
    expect(ms).toBeLessThan(DEFAULTS["zoom.animMs"] + 17)
    const xs = views.map((v) => onStage(point, v).x)
    for (let i = 1; i < xs.length; i++) expect(xs[i]!).toBeGreaterThanOrEqual(xs[i - 1]! - 1e-9)
  })

  it("is two taps within zoom.doubleTapMs and zoom.doubleTapSlopPx", () => {
    const win = { ms: DEFAULTS["zoom.doubleTapMs"], slopPx: DEFAULTS["zoom.doubleTapSlopPx"] }
    const first = { at: 1000, x: 100, y: 100 }
    expect(isDoubleTap(first, { at: 1300, x: 110, y: 120 }, win)).toBe(true)
    expect(isDoubleTap(first, { at: 1301, x: 100, y: 100 }, win)).toBe(false)
    expect(isDoubleTap(first, { at: 1100, x: 125, y: 100 }, win)).toBe(false)
    expect(isDoubleTap(null, first, win)).toBe(false)
  })
})

import { gsap } from "gsap"
import { DEFAULTS } from "@/settings/file"
import { hurry, landingOf, scenes, shortPan } from "./camera"
import { clusterOf, gridArea, stackOrder, stackSize } from "./gather"
import { screenOf, type Plane, type Rect } from "./layer"
import { pan } from "./pan"

const H = 900
const stage: Rect = { x: 412.25, y: 96.5, width: 515.5, height: 687.33 }
const plane = (x: number, y: number): Plane => ({ x, y, w: 310, h: 414, rot: 2, z: 1, opacity: 1, blur: 0, radius: 12 })

describe("the outro's pan", () => {
  it("moves the Gemini scene up and the analyzer up from below by the camera, with no gap between them (OT3)", () => {
    for (const cam of [0, 1, 225.5, 450, 899, H]) {
      const s = scenes(cam, H)
      expect(s.editor - s.intro, `camera at ${cam}`).toBe(H)
      expect(s.canvas + s.intro).toBe(0)
    }
    expect(scenes(0, H)).toMatchObject({ intro: -0, editor: H })
    expect(scenes(H, H)).toMatchObject({ intro: -H, editor: 0 })
  })

  it("lands frame 01's plane exactly over the stage image when the camera has come down a viewport (OT6)", () => {
    for (const root of [{ x: 0, y: 0 }, { x: 12, y: -3.5 }]) {
      for (const offset of [{ x: 0, y: 0 }, { x: 40, y: -20.25 }]) {
        const origin = { x: root.x + offset.x, y: root.y + offset.y }
        const at = landingOf(stage, origin, H)
        const s = screenOf({ ...at, rot: 0, z: 0 }, { x: 700, y: 450, scale: 1 }, offset, { y: H })
        const drawn = { x: root.x + s.x - s.w / 2, y: root.y + s.y - s.h / 2, width: s.w, height: s.h }
        for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(drawn[k] - stage[k]), k).toBeLessThan(1e-9)
      }
    }
  })

  it("flies the cards in top-first order and lands frame 01 on the screen with the tail faded out", () => {
    const order = stackOrder(50, 1)
    const view = { width: 1440, height: H }
    const stack = clusterOf(order, gridArea({ x: 0, y: 56, width: 1440, height: 690 }, view), stackSize(view, 3 / 4), 1, 10)
    const planes = stack.map((b) => ({ ...plane(b.x, b.y), ...b }))
    const group = { x: 720, y: 450, scale: 1.04 }
    const camera = { y: 0 }
    const moved: number[] = []
    const moments: string[] = []
    const target = { ...landingOf(stage, { x: 0, y: 0 }, H), radius: 17 }
    const tl = pan({ gsap, settings: DEFAULTS, planes, order, group, camera, height: H, target, move: (y) => moved.push(y), moment: (m) => moments.push(m) })
    tl.pause()
    expect(tl.duration()).toBeCloseTo((DEFAULTS["outro.panMs"] + DEFAULTS["outro.spread"]) / 1000, 6)
    tl.progress(0.25)
    const first = order[1]!
    const last = order.at(-1)!
    expect(planes[0]!.y).toBeGreaterThan(stack[0]!.y)
    expect(planes[first]!.y).toBeGreaterThan(stack[first]!.y)
    expect(planes[last]!.y - camera.y).toBeCloseTo(stack[last]!.y, 5)
    expect(planes[first]!.opacity).toBe(1)
    expect(camera.y).toBeGreaterThan(0)
    expect(camera.y).toBeLessThan(H)
    for (const fraction of [0.25, 0.4, 0.55, 0.7, 0.85]) {
      tl.progress(fraction)
      for (const i of order.slice(1)) {
        const card = screenOf(planes[i]!, group, { x: 0, y: 0 }, camera)
        expect(card.y - card.h / 2, `frame ${i + 1} stays in the viewport at ${fraction}`).toBeGreaterThan(0)
      }
    }
    // Sample the authored timeline, independently of software GL frame delivery.
    // A two-frame paint gap near the handoff should not remove a pile of translucent cards at once.
    const tail = order.slice(1).map((i) => planes[i]!)
    tl.time(tl.duration() - 0.35)
    expect(tail.some((p) => p.opacity > 0 && p.opacity < 1), "the trail fades before it lands").toBe(true)
    tl.time(tl.duration() - 0.16)
    expect(tail.filter((p) => p.opacity > 0).length, "the lead flies alone near the DOM handoff").toBe(0)
    expect(planes[0]!.opacity).toBe(1)
    tl.progress(1)
    expect(camera.y).toBe(H)
    expect(moved.at(-1)).toBe(H)
    expect(group.scale).toBe(1)
    const lead = planes[order[0]!]!
    expect(lead).toMatchObject({ x: target.x, y: target.y, w: target.w, h: target.h, rot: 0, radius: 17, blur: 0, opacity: 1 })
    expect(lead.z).toBeGreaterThan(Math.max(...planes.filter((p) => p !== lead).map((p) => p.z)))
    for (const i of order.slice(1)) expect(planes[i], `plane ${i}`).toMatchObject({ x: target.x, y: target.y, opacity: 0 })
    expect(moments).toEqual(["pan"])
  })

  it("finishes a pan under way within the short pan's time when skipped (OT5)", () => {
    const camera = { y: 0 }
    const tl = gsap.timeline({ paused: true }).to(camera, { y: H, duration: DEFAULTS["outro.panMs"] / 1000 })
    tl.progress(0.2)
    hurry(tl, DEFAULTS)
    expect((tl.duration() - tl.time()) / tl.timeScale()).toBeCloseTo(DEFAULTS["outro.skipPanMs"] / 1000, 6)
    const late = gsap.timeline({ paused: true }).to(camera, { y: H, duration: DEFAULTS["outro.panMs"] / 1000 })
    late.progress(0.9)
    hurry(late, DEFAULTS)
    expect(late.timeScale(), "never slower than it was going").toBe(1)
  })

  it("runs the short pan in OT5's time on OT3's ease", () => {
    const camera = { y: 0 }
    const moved: number[] = []
    const tween = shortPan({ gsap, settings: DEFAULTS, camera, height: H, move: (y) => moved.push(y) })
    tween.pause()
    expect(tween.duration()).toBeCloseTo(DEFAULTS["outro.skipPanMs"] / 1000, 6)
    tween.progress(1)
    expect(camera.y).toBe(H)
    expect(moved.at(-1)).toBe(H)
  })
})

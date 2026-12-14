import { gsap } from "gsap"
import { DEFAULTS } from "@/settings/file"
import { gather, spreadDelays, stackOf, stackOrder, stackParams, stackSize } from "./gather"
import type { Plane } from "./layer"

const VIEW = { width: 1440, height: 900 }
const ASPECT = 3 / 4
const ids = (n: number) => Array.from({ length: n }, (_, i) => i)

describe("the outro's stack", () => {
  it("reads OT1 and OT4 from the registry's rows", () => {
    expect(stackParams(DEFAULTS)).toEqual({
      seed: DEFAULTS["outro.seed"],
      gatherMs: DEFAULTS["outro.gatherMs"],
      spread: DEFAULTS["outro.spread"],
      spreadEase: DEFAULTS["outro.spreadEase"],
    })
  })

  it("keeps frame 01 on top and every frame once, for seeds 1 to 100 (OT1)", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const order = stackOrder(50, seed)
      expect(order[0], `seed ${seed}`).toBe(0)
      expect([...order].sort((a, b) => a - b), `seed ${seed}`).toEqual(ids(50))
    }
  })

  it("shuffles the frames under frame 01 by the seed, the same way each time", () => {
    expect(stackOrder(50, 1)).toEqual(stackOrder(50, 1))
    expect(stackOrder(50, 1)).not.toEqual(stackOrder(50, 2))
    for (let seed = 1; seed <= 100; seed++) expect(stackOrder(50, seed), `seed ${seed}`).not.toEqual(ids(50))
  })

  it("spreads from the top of the stack, which goes first, and never gives two images the same gap (OT7)", () => {
    const p = stackParams(DEFAULTS)
    const delays = spreadDelays(50, p)
    expect(delays[0]).toBe(0)
    expect(delays.slice(1).every((d) => d > 0)).toBe(true)
    expect(Math.max(...delays)).toBeCloseTo(p.spread, 6)
    const sorted = [...delays].sort((a, b) => a - b)
    const gaps = sorted.slice(1).map((d, i) => d - sorted[i]!)
    for (let i = 0; i < gaps.length; i++) {
      for (let j = i + 1; j < gaps.length; j++) expect(Math.abs(gaps[i]! - gaps[j]!), `gaps ${i + 1} and ${j + 1}`).toBeGreaterThan(1e-6)
    }
  })

  it("piles every frame on one centre, frame 01 highest and straight, the rest tilted by the seed", () => {
    const order = stackOrder(50, 1)
    const stack = stackOf(order, VIEW, stackSize(VIEW, ASPECT), 1)
    expect(new Set(stack.map((b) => b.x))).toEqual(new Set([VIEW.width / 2]))
    expect(stack[0]!.z).toBeGreaterThan(Math.max(...stack.slice(1).map((b) => b.z)))
    expect(stack[0]!.rot).toBe(0)
    order.forEach((frame, depth) => expect(stack[frame]!.z, `depth ${depth}`).toBe(50 - depth))
    expect(new Set(stack.slice(1).map((b) => b.rot)).size, "no two tilts alike").toBe(49)
    expect(stackOf(order, VIEW, stackSize(VIEW, ASPECT), 1)).toEqual(stack)
  })

  it("fits the stack's image inside the viewport at every aspect", () => {
    for (const view of [VIEW, { width: 393, height: 852 }, { width: 852, height: 393 }]) {
      for (const aspect of [9 / 16, 3 / 4, 1, 16 / 9]) {
        const s = stackSize(view, aspect)
        expect(s.w / s.h).toBeCloseTo(aspect, 6)
        expect(s.w).toBeLessThan(view.width)
        expect(s.h).toBeLessThan(view.height)
      }
    }
  })

  it("gathers every plane into the stack in OT4's time, frame 01 landing first", () => {
    const planes: Plane[] = ids(50).map((i) => ({ x: 100 + i, y: -400, w: 400, h: 536, rot: 0, z: 0, opacity: 1, blur: 0, radius: 24 }))
    const moments: string[] = []
    const tl = gather({ gsap, settings: DEFAULTS, view: VIEW, aspect: ASPECT, planes, group: { x: 720, y: 450, scale: 1 }, chrome: [], moment: (m) => moments.push(m) })
    tl.pause()
    expect(tl.duration()).toBeCloseTo((DEFAULTS["outro.gatherMs"] + DEFAULTS["outro.spread"]) / 1000, 6)
    tl.progress(1)
    const order = stackOrder(50, DEFAULTS["outro.seed"])
    const stack = stackOf(order, VIEW, stackSize(VIEW, ASPECT), DEFAULTS["outro.seed"])
    planes.forEach((p, i) => {
      for (const k of ["x", "y", "w", "h", "rot"] as const) expect(p[k], `frame ${i + 1} ${k}`).toBeCloseTo(stack[i]![k], 5)
      expect(p.z).toBe(stack[i]!.z)
      expect(p.blur).toBe(0)
    })
    expect(moments).toEqual(["gather", "rest"])
  })
})

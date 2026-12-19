import { vi } from "vitest"
import { gsap } from "gsap"
import { DEFAULTS } from "@/settings/file"
import { registry } from "@/settings/registry"
import { clusterOf, fanPile, gather, gatherParams, gridArea, gridOf, spreadDelays, stackOf, stackOrder, stackSize, TOP_CARDS, TOP_GAP } from "./gather"
import type { Box, Plane, Rect } from "./layer"

const VIEW = { width: 1440, height: 900 }
const ASPECT = 3 / 4
// The thread's box: under Gemini's 56 px header, over the composer.
const THREAD: Rect = { x: 0, y: 56, width: 1440, height: 690 }
// The "Start Analysis" label's row under the grid: the 40 px pill and 8 px over it.
const LABEL_ROW = 48
const ids = (n: number) => Array.from({ length: n }, (_, i) => i)
const gridParams = { columns: DEFAULTS["outro.columns"], scatter: DEFAULTS["outro.scatter"], rotation: DEFAULTS["outro.rotation"], seed: DEFAULTS["outro.seed"] }

// The box an image covers on screen, tilt included, with the grid breathing out about the view's centre.
function extent(b: Box, view: { width: number; height: number }, scale: number) {
  const t = (b.rot * Math.PI) / 180
  const hx = ((Math.abs(b.w * Math.cos(t)) + Math.abs(b.h * Math.sin(t))) / 2) * scale
  const hy = ((Math.abs(b.w * Math.sin(t)) + Math.abs(b.h * Math.cos(t))) / 2) * scale
  const x = view.width / 2 + (b.x - view.width / 2) * scale
  const y = view.height / 2 + (b.y - view.height / 2) * scale
  return { left: x - hx, right: x + hx, top: y - hy, bottom: y + hy }
}

describe("the outro's stack and grid", () => {
  it("reads OT1 and OT4 from the registry's rows", () => {
    expect(gatherParams(DEFAULTS)).toEqual({
      seed: DEFAULTS["outro.seed"],
      gatherMs: DEFAULTS["outro.gatherMs"],
      spread: DEFAULTS["outro.spread"],
      spreadEase: DEFAULTS["outro.spreadEase"],
      columns: DEFAULTS["outro.columns"],
      scatter: DEFAULTS["outro.scatter"],
      rotation: DEFAULTS["outro.rotation"],
      gridMs: DEFAULTS["outro.gridMs"],
      clusterMs: DEFAULTS["outro.clusterMs"],
    })
  })

  it("keeps frame 01 on top and every frame once, for seeds 1 to 100 (OT1)", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const order = stackOrder(50, seed)
      expect(order[0], `seed ${seed}`).toBe(0)
      expect([...order].sort((a, b) => a - b), `seed ${seed}`).toEqual(ids(50))
    }
  })

  it("draws the cards just under frame 01 from far apart in the run, since neighbouring frames look alike", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const top = stackOrder(50, seed).slice(0, TOP_CARDS)
      for (const a of top) for (const b of top) if (a !== b) expect(Math.abs(a - b), `seed ${seed}: frames ${a + 1} and ${b + 1}`).toBeGreaterThanOrEqual(TOP_GAP)
    }
  })

  it("shuffles the frames under frame 01 by the seed, the same way each time", () => {
    expect(stackOrder(50, 1)).toEqual(stackOrder(50, 1))
    expect(stackOrder(50, 1)).not.toEqual(stackOrder(50, 2))
    for (let seed = 1; seed <= 100; seed++) expect(stackOrder(50, seed), `seed ${seed}`).not.toEqual(ids(50))
  })

  it("spreads from the top of the stack, which goes first, and never gives two images the same gap (OT7)", () => {
    const p = gatherParams(DEFAULTS)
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

  it("lays a loose grid of `columns` in the thread's box, frame 01 at the top left, each image off its cell by at most `scatter` and tilted at most `rotation`", () => {
    const grid = gridOf(50, THREAD, ASPECT, gridParams)
    expect(gridOf(50, THREAD, ASPECT, gridParams)).toEqual(grid)
    expect(gridOf(50, THREAD, ASPECT, { ...gridParams, seed: gridParams.seed + 1 })).not.toEqual(grid)
    const cell = { w: grid[1]!.cell.w, h: grid[1]!.cell.h }
    grid.forEach((b, i) => {
      const col = i % gridParams.columns
      const row = Math.floor(i / gridParams.columns)
      expect(Math.abs(b.x - b.cell.x), `frame ${i + 1}`).toBeLessThanOrEqual((cell.w * gridParams.scatter) / 100 + 1e-9)
      expect(Math.abs(b.y - b.cell.y)).toBeLessThanOrEqual((cell.h * gridParams.scatter) / 100 + 1e-9)
      expect(Math.abs(b.rot)).toBeLessThanOrEqual(gridParams.rotation)
      expect(b.cell.x).toBeCloseTo(grid[col]!.cell.x, 6)
      expect(b.cell.y).toBeCloseTo(grid[row * gridParams.columns]!.cell.y, 6)
      expect(b.w / b.h).toBeCloseTo(ASPECT, 6)
    })
    expect(grid[0]!.cell.x).toBe(Math.min(...grid.map((b) => b.cell.x)))
    expect(grid[0]!.cell.y).toBe(Math.min(...grid.map((b) => b.cell.y)))
    expect(new Set(grid.map((b) => b.rot)).size, "no two tilts alike").toBe(50)
  })

  it("keeps the breathing grid inside the thread with room under it for the label, on every device", () => {
    const cases = [
      { view: VIEW, thread: THREAD },
      { view: { width: 834, height: 1194 }, thread: { x: 0, y: 56, width: 834, height: 990 } },
      { view: { width: 393, height: 852 }, thread: { x: 0, y: 56, width: 393, height: 640 } },
      { view: { width: 852, height: 393 }, thread: { x: 0, y: 56, width: 852, height: 220 } },
    ]
    for (const { view, thread } of cases) {
      for (const aspect of [9 / 16, 3 / 4, 1, 16 / 9]) {
        for (const seed of [1, 2, 3, 7, 42]) {
          const grid = gridOf(50, gridArea(thread, view), aspect, { ...gridParams, seed })
          const boxes = grid.map((b) => extent(b, view, 1))
          const at = `${view.width}x${view.height}, aspect ${aspect.toFixed(2)}, seed ${seed}`
          expect(Math.min(...boxes.map((b) => b.left)), at).toBeGreaterThanOrEqual(thread.x)
          expect(Math.max(...boxes.map((b) => b.right)), at).toBeLessThanOrEqual(thread.x + thread.width)
          expect(Math.min(...boxes.map((b) => b.top)), at).toBeGreaterThanOrEqual(thread.y)
          expect(Math.max(...boxes.map((b) => b.bottom)) + LABEL_ROW, at).toBeLessThanOrEqual(thread.y + thread.height)
          const pile = clusterOf(stackOrder(50, seed), gridArea(thread, view), stackSize(view, aspect), seed, gridParams.rotation)
          const cardBounds = pile.map((b) => extent(b, view, 1))
          expect(Math.min(...cardBounds.map((b) => b.left)), at).toBeGreaterThanOrEqual(thread.x)
          expect(Math.max(...cardBounds.map((b) => b.right)), at).toBeLessThanOrEqual(thread.x + thread.width)
          expect(Math.min(...cardBounds.map((b) => b.top)), at).toBeGreaterThanOrEqual(thread.y)
          expect(Math.max(...cardBounds.map((b) => b.bottom)) + LABEL_ROW, at).toBeLessThanOrEqual(thread.y + thread.height)
        }
      }
    }
  })

  it("keeps every image inside its area at the widest scatter and tilt the pane allows", () => {
    const widest = { ...gridParams, scatter: registry["outro.scatter"].max, rotation: registry["outro.rotation"].max }
    for (const area of [THREAD, { x: 0, y: 56, width: 393, height: 640 }, { x: 0, y: 56, width: 852, height: 220 }]) {
      for (const columns of [registry["outro.columns"].min, gridParams.columns, registry["outro.columns"].max]) {
        for (const aspect of [9 / 16, 1, 16 / 9]) {
          const view = { width: area.width * 2, height: area.height * 2 }
          const boxes = gridOf(50, area, aspect, { ...widest, columns }).map((b) => extent(b, view, 1))
          const at = `${area.width}x${area.height}, ${columns} columns, aspect ${aspect.toFixed(2)}`
          expect(Math.min(...boxes.map((b) => b.left)), at).toBeGreaterThanOrEqual(area.x - 1e-9)
          expect(Math.max(...boxes.map((b) => b.right)), at).toBeLessThanOrEqual(area.x + area.width + 1e-9)
          expect(Math.min(...boxes.map((b) => b.top)), at).toBeGreaterThanOrEqual(area.y - 1e-9)
          expect(Math.max(...boxes.map((b) => b.bottom)), at).toBeLessThanOrEqual(area.y + area.height + 1e-9)
        }
      }
    }
  })

  it("loosens the top print and the prints underneath, then returns to the resting pile", () => {
    const order = stackOrder(8, 1)
    const area = gridArea(THREAD, VIEW)
    const pile = clusterOf(order, area, stackSize(VIEW, ASPECT), 1, 10)
    const planes: Plane[] = pile.map((card) => ({ ...card, opacity: 1, blur: 0, radius: 10 }))
    const render = vi.fn()
    const fan = fanPile(gsap, planes, order, render)
    const lead = order[0]!
    expect(pile[lead]!.rot).not.toBe(0)
    fan.progress(1)
    expect(planes[lead]!.x).not.toBe(pile[lead]!.x)
    expect(planes[lead]!.rot).not.toBe(pile[lead]!.rot)
    expect(planes[order[1]!]!.y).not.toBe(pile[order[1]!]!.y)
    fan.progress(0)
    for (const key of ["x", "y", "rot"] as const) {
      expect(planes[lead]![key]).toBeCloseTo(pile[lead]![key], 5)
    }
    expect(render).toHaveBeenCalled()
    fan.kill()
  })

  it("gathers every plane into the stack, spreads into the grid, and folds back into the pile (OT4)", () => {
    const planes: Plane[] = ids(50).map((i) => ({ x: 100 + i, y: -400, w: 400, h: 536, rot: 0, z: 0, opacity: 1, blur: 0, radius: 24 }))
    const moments: string[] = []
    const atGrid: Plane[] = []
    const atCluster: Plane[] = []
    const moment = (m: string) => {
      moments.push(m)
      if (m === "grid") atGrid.push(...planes.map((p) => ({ ...p })))
      if (m === "cluster") atCluster.push(...planes.map((p) => ({ ...p })))
    }
    const tl = gather({ gsap, settings: DEFAULTS, view: VIEW, area: THREAD, aspect: ASPECT, planes, group: { x: 720, y: 450, scale: 1 }, chrome: [], moment })
    tl.pause()
    const stackS = (DEFAULTS["outro.gatherMs"] + DEFAULTS["outro.spread"]) / 1000
    const gridS = (DEFAULTS["outro.gridMs"] + DEFAULTS["outro.spread"]) / 1000
    const clusterS = (DEFAULTS["outro.clusterMs"] + DEFAULTS["outro.spread"]) / 1000
    expect(tl.duration(), "the stack and grid each hold for a beat").toBeCloseTo(stackS + gridS + clusterS + 0.55, 6)
    tl.progress(1)
    const order = stackOrder(50, DEFAULTS["outro.seed"])
    const stack = stackOf(order, VIEW, stackSize(VIEW, ASPECT), DEFAULTS["outro.seed"])
    atGrid.forEach((p, i) => {
      for (const k of ["x", "y", "w", "h", "rot"] as const) expect(p[k], `frame ${i + 1} ${k} on the stack`).toBeCloseTo(stack[i]![k], 5)
    })
    const area = gridArea(THREAD, VIEW)
    const grid = gridOf(50, area, ASPECT, gridParams)
    const pile = clusterOf(order, area, stackSize(VIEW, ASPECT), gridParams.seed, gridParams.rotation)
    planes.forEach((p, i) => {
      for (const k of ["x", "y", "w", "h", "rot"] as const) {
        expect(atCluster[i]![k], `frame ${i + 1} ${k} in the grid`).toBeCloseTo(grid[i]![k], 5)
        expect(p[k], `frame ${i + 1} ${k} in the resting pile`).toBeCloseTo(pile[i]![k], 5)
      }
      expect(p.z).toBe(stack[i]!.z)
      expect(p.blur).toBe(0)
    })
    expect(moments).toEqual(["gather", "grid", "cluster", "rest"])
  })
})

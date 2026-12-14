import { DEFAULTS } from "@/settings/file"
import { clusterOf, gridOf, spreadDelays, stackGridParams, stackOf, stackOrder, TOP_CARDS, TOP_GAP } from "./stackGrid"

const P = stackGridParams(DEFAULTS)
const VIEW = { width: 1440, height: 900 }
const SIZE = { w: 300, h: 400 }

describe("stack-grid", () => {
  it("reads OT6 and OT7 from the registry's rows", () => {
    expect(P).toEqual({
      columns: DEFAULTS["outro.stack-grid.columns"],
      scatter: DEFAULTS["outro.stack-grid.scatter"],
      rotation: DEFAULTS["outro.stack-grid.rotation"],
      seed: DEFAULTS["outro.stack-grid.seed"],
      gridMs: DEFAULTS["outro.stack-grid.gridMs"],
      clusterMs: DEFAULTS["outro.stack-grid.clusterMs"],
      dealMs: DEFAULTS["outro.stack-grid.dealMs"],
      spread: DEFAULTS["outro.stack-grid.spread"],
      spreadEase: DEFAULTS["outro.stack-grid.spreadEase"],
    })
  })

  it("spreads from frame 01, which goes first, and never gives two images the same gap", () => {
    const delays = spreadDelays(50, P)
    expect(delays[0]).toBe(0)
    expect(delays.slice(1).every((d) => d > 0)).toBe(true)
    expect(Math.max(...delays)).toBeCloseTo(P.spread, 6)
    const sorted = [...delays].sort((a, b) => a - b)
    const gaps = sorted.slice(1).map((d, i) => d - sorted[i]!)
    for (let i = 0; i < gaps.length; i++) {
      for (let j = i + 1; j < gaps.length; j++) expect(Math.abs(gaps[i]! - gaps[j]!), `gaps ${i + 1} and ${j + 1}`).toBeGreaterThan(1e-6)
    }
  })

  it("stacks the images on one centre, frame 01 on top", () => {
    const stack = stackOf(50, VIEW, SIZE)
    expect(new Set(stack.map((b) => b.x))).toEqual(new Set([VIEW.width / 2]))
    expect(stack[0]!.z).toBeGreaterThan(Math.max(...stack.slice(1).map((b) => b.z)))
  })

  it("lays a loose grid of `columns` from the seed, each image off its cell by at most `scatter` and tilted at most `rotation`", () => {
    const grid = gridOf(50, VIEW, SIZE, P)
    expect(gridOf(50, VIEW, SIZE, P)).toEqual(grid)
    expect(gridOf(50, VIEW, SIZE, { ...P, seed: P.seed + 1 })).not.toEqual(grid)
    const cell = { w: grid[1]!.cell.w, h: grid[1]!.cell.h }
    grid.forEach((b, i) => {
      const col = i % P.columns
      const row = Math.floor(i / P.columns)
      expect(Math.abs(b.x - b.cell.x), `image ${i + 1}`).toBeLessThanOrEqual((cell.w * P.scatter) / 100 + 1e-9)
      expect(Math.abs(b.y - b.cell.y)).toBeLessThanOrEqual((cell.h * P.scatter) / 100 + 1e-9)
      expect(Math.abs(b.rot)).toBeLessThanOrEqual(P.rotation)
      expect(b.cell.x).toBeCloseTo(grid[col]!.cell.x, 6)
      expect(b.cell.y).toBeCloseTo(grid[row * P.columns]!.cell.y, 6)
      expect(b.x - b.w / 2).toBeGreaterThanOrEqual(-cell.w)
      expect(b.x + b.w / 2).toBeLessThanOrEqual(VIEW.width + cell.w)
    })
    expect(new Set(grid.map((b) => b.rot)).size, "no two tilts alike").toBe(50)
  })

  it("shuffles the stack from the seed, frame 01 always on top and the cards under it far apart in the run", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const depth = stackOrder(50, seed)
      expect([...depth].sort((a, b) => a - b), `seed ${seed}`).toEqual(Array.from({ length: 50 }, (_, i) => i))
      expect(depth[0], `seed ${seed}`).toBe(0)
      const top = Array.from({ length: TOP_CARDS }, (_, d) => depth.indexOf(d))
      for (const a of top) for (const b of top) if (a !== b) expect(Math.abs(a - b), `seed ${seed}: frames ${a + 1} and ${b + 1}`).toBeGreaterThanOrEqual(TOP_GAP)
    }
    expect(stackOrder(50, P.seed)).toEqual(stackOrder(50, P.seed))
    expect(stackOrder(50, P.seed + 1)).not.toEqual(stackOrder(50, P.seed))
    expect(stackOrder(50, P.seed).slice(1, TOP_CARDS)).not.toEqual([1, 2, 3, 4, 5])
  })

  it("stacks and clusters each frame at its shuffled depth", () => {
    const depth = stackOrder(50, P.seed)
    const stack = stackOf(50, VIEW, SIZE, depth)
    const cluster = clusterOf(50, VIEW, SIZE, P, depth)
    for (let f = 0; f < 50; f++) {
      expect(stack[f]!.z).toBe(50 - depth[f]!)
      expect(cluster[f]!.z).toBe(50 - depth[f]!)
    }
    expect(cluster[0]).toMatchObject({ x: VIEW.width / 2, y: VIEW.height / 2, rot: 0 })
  })

  it("gathers a cluster at the centre, frame 01 on top", () => {
    const cluster = clusterOf(50, VIEW, SIZE, P)
    const cx = cluster.reduce((a, b) => a + b.x, 0) / 50
    const cy = cluster.reduce((a, b) => a + b.y, 0) / 50
    expect(Math.abs(cx - VIEW.width / 2)).toBeLessThan(SIZE.w / 2)
    expect(Math.abs(cy - VIEW.height / 2)).toBeLessThan(SIZE.h / 2)
    expect(cluster[0]!.z).toBeGreaterThan(Math.max(...cluster.slice(1).map((b) => b.z)))
  })
})

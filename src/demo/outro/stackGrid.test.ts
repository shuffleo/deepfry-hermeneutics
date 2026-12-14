import { stackOf, stackOrder } from "@/motion/outro/gather"
import { DEMO_DEFAULTS } from "../settings"
import { clusterOf, frameOf, gridOf, landings, stackGridParams } from "./stackGrid"

const P = stackGridParams(DEMO_DEFAULTS)
const VIEW = { width: 1440, height: 900 }
const SIZE = { w: 300, h: 400 }
const stage = { x: 100, y: 80, width: 400, height: 536 }
const tile = (i: number) => ({ x: 20 + 30 * i, y: 800, width: 28, height: 72 })

describe("the stack-grid demo (OT8)", () => {
  it("reads its rows from the demo's own pane", () => {
    expect(P).toEqual({
      columns: DEMO_DEFAULTS["outro.stack-grid.columns"],
      scatter: DEMO_DEFAULTS["outro.stack-grid.scatter"],
      rotation: DEMO_DEFAULTS["outro.stack-grid.rotation"],
      seed: DEMO_DEFAULTS["outro.stack-grid.seed"],
      gridMs: DEMO_DEFAULTS["outro.stack-grid.gridMs"],
      clusterMs: DEMO_DEFAULTS["outro.stack-grid.clusterMs"],
      dealMs: DEMO_DEFAULTS["outro.stack-grid.dealMs"],
      spread: DEMO_DEFAULTS["outro.stack-grid.spread"],
      spreadEase: DEMO_DEFAULTS["outro.stack-grid.spreadEase"],
    })
  })

  it("starts from the outro's stack, frame 01 on top", () => {
    const stack = stackOf(stackOrder(50, P.seed), VIEW, SIZE, P.seed)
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

  it("gathers a cluster at the centre, frame 01 on top", () => {
    const cluster = clusterOf(50, VIEW, SIZE, P)
    const cx = cluster.reduce((a, b) => a + b.x, 0) / 50
    const cy = cluster.reduce((a, b) => a + b.y, 0) / 50
    expect(Math.abs(cx - VIEW.width / 2)).toBeLessThan(SIZE.w / 2)
    expect(Math.abs(cy - VIEW.height / 2)).toBeLessThan(SIZE.h / 2)
    expect(cluster[0]!.z).toBeGreaterThan(Math.max(...cluster.slice(1).map((b) => b.z)))
  })

  it("deals frame 01 onto the stage and every frame onto its tile", () => {
    const tiles = new Map(Array.from({ length: 50 }, (_, i) => [i + 1, tile(i)] as const))
    const l = landings(50, stage, tiles)
    expect(l).toHaveLength(51)
    expect(l[0]).toEqual({ round: 1, key: "stage", rect: stage, behind: false })
    l.slice(1).forEach((x, i) => expect(x).toEqual({ round: i + 1, key: i + 1, rect: tile(i), behind: false }))
    l.forEach((x, plane) => expect(frameOf(plane) + 1).toBe(x.round))
  })

  it("deals every frame stacked behind frame 01 on the stage when no tile is there", () => {
    const l = landings(50, stage, new Map())
    expect(l[0]).toEqual({ round: 1, key: "stage", rect: stage, behind: false })
    for (const x of l.slice(1)) expect(x).toMatchObject({ key: x.round, rect: stage, behind: true })
  })
})

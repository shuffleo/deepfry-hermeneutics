import { OUTRO_VARIANTS } from "@/model/phase"
import { frameOf, landings, VARIANTS } from "./variants"

const stage = { x: 100, y: 80, width: 400, height: 536 }
const tile = (i: number) => ({ x: 20 + 30 * i, y: 800, width: 28, height: 72 })

describe("the outro's variants", () => {
  it("has one function per variant", () => {
    expect(Object.keys(VARIANTS).sort()).toEqual([...OUTRO_VARIANTS].sort())
  })

  it("lands frame 01 on the stage and every frame on its tile", () => {
    const tiles = new Map(Array.from({ length: 50 }, (_, i) => [i + 1, tile(i)] as const))
    const l = landings(50, stage, tiles)
    expect(l).toHaveLength(51)
    expect(l[0]).toEqual({ round: 1, key: "stage", rect: stage, behind: false })
    l.slice(1).forEach((x, i) => expect(x).toEqual({ round: i + 1, key: i + 1, rect: tile(i), behind: false }))
  })

  it("shows on each plane the frame its landing is for", () => {
    const l = landings(50, stage, new Map())
    l.forEach((x, plane) => expect(frameOf(plane) + 1).toBe(x.round))
  })

  it("lands every frame stacked behind frame 01 on the stage when no tile is there, as with the page wheel (OT3)", () => {
    const l = landings(50, stage, new Map())
    expect(l[0]).toEqual({ round: 1, key: "stage", rect: stage, behind: false })
    for (const x of l.slice(1)) expect(x).toMatchObject({ key: x.round, rect: stage, behind: true })
  })
})

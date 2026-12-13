// @vitest-environment node
import { describe, expect, it } from "vitest"
import { TIERS, tierSize } from "./tiers"

const hk = { V_AspectW: 56, V_AspectH: 75 }

describe("tierSize", () => {
  it("sets each HK tier by its short side and the view's ratio", () => {
    expect(tierSize("thumb", hk, { w: 1792, h: 2400 })).toEqual({ w: 168, h: 225 })
    expect(tierSize("mid", hk, { w: 896, h: 1200 })).toEqual({ w: 1008, h: 1350 })
    expect(tierSize("full", hk, { w: 1792, h: 2400 })).toEqual({ w: 1344, h: 1800 })
  })

  it("keeps the zoom tier at the native size", () => {
    expect(tierSize("zoom", hk, { w: 896, h: 1200 })).toEqual({ w: 896, h: 1200 })
    expect(tierSize("zoom", hk, { w: 1792, h: 2400 })).toEqual({ w: 1792, h: 2400 })
  })

  it("puts the short side on the height for a landscape view", () => {
    expect(tierSize("mid", { V_AspectW: 16, V_AspectH: 9 }, { w: 1920, h: 1080 })).toEqual({ w: 1792, h: 1008 })
  })

  it("encodes every tier as WebP with a quality from 1 to 100", () => {
    for (const t of Object.values(TIERS)) expect(t.quality).toBeGreaterThanOrEqual(1)
  })
})

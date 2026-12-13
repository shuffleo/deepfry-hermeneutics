import { describe, expect, it } from "vitest"
import { backingSize, stageTier } from "./tier"

describe("the stage tier (MD6)", () => {
  it("is mid up to 1008 device pixels across the stage and full above", () => {
    expect(stageTier(1008, 1)).toBe("mid")
    expect(stageTier(1009, 1)).toBe("full")
    expect(stageTier(504, 2)).toBe("mid")
    expect(stageTier(505, 2)).toBe("full")
    expect(stageTier(393, 3)).toBe("full")
  })
})

describe("the stage's backing store", () => {
  it("matches the stage in device pixels, at the stage's shape", () => {
    expect(backingSize({ width: 497, height: 666 }, 1, 1008)).toEqual({ width: 497, height: 666 })
    expect(backingSize({ width: 300, height: 402 }, 3, 1344)).toEqual({ width: 900, height: 1206 })
  })

  it("never grows wider than the source frame", () => {
    expect(backingSize({ width: 600, height: 804 }, 3, 1344)).toEqual({ width: 1344, height: 1801 })
    expect(backingSize({ width: 360, height: 482 }, 3, 1080)).toEqual({ width: 1080, height: 1446 })
  })
})

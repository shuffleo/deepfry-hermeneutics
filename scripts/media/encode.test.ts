// @vitest-environment node
import { describe, expect, it } from "vitest"
import { CHUNK_LIMIT, deliverySize, parseGop, planChunks } from "./encode"

const hk = { V_AspectW: 56, V_AspectH: 75 }

describe("deliverySize", () => {
  it("keeps a clip within 1 px of the view's ratio at its width", () => {
    expect(deliverySize({ w: 1080, h: 1446 }, hk)).toEqual({ w: 1080, h: 1446 })
  })

  it("centre-crops the width to the nearest even number otherwise", () => {
    expect(deliverySize({ w: 1080, h: 1440 }, hk)).toEqual({ w: 1076, h: 1440 })
  })

  it("crops the height of a clip taller than the ratio", () => {
    expect(deliverySize({ w: 1080, h: 1500 }, hk)).toEqual({ w: 1080, h: 1446 })
  })
})

describe("parseGop", () => {
  it("takes one keyframe per clip, or every 12, 6 or 1 frames", () => {
    expect(parseGop("clip")).toBe("clip")
    expect(parseGop("12")).toBe(12)
    expect(parseGop("1")).toBe(1)
    expect(() => parseGop("0")).toThrow()
    expect(() => parseGop("abc")).toThrow()
  })
})

describe("planChunks", () => {
  it("groups clips in order into chunks under Pages' 25 MiB file limit", () => {
    const mb = 1024 * 1024
    const chunks = planChunks([10 * mb, 10 * mb, 10 * mb, 3 * mb, 20 * mb, 1 * mb])
    expect(chunks).toEqual([[0, 1], [2, 3], [4, 5]])
    for (const c of chunks) expect(c.reduce((s, i) => s + [10, 10, 10, 3, 20, 1][i]! * mb, 0)).toBeLessThan(CHUNK_LIMIT)
  })

  it("refuses a single clip over the limit", () => {
    expect(() => planChunks([CHUNK_LIMIT + 1])).toThrow()
  })
})

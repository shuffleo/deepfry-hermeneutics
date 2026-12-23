// @vitest-environment node
import { expect, test } from "vitest"
import { round } from "../../src/model/types"
import { validateCatalog } from "./catalog"

const key = "hk.krea"
const F_Hash = "a".repeat(64)
const frame = {
  F_Round: round(1), F_NatW: 900, F_NatH: 1200, F_Hash,
  F_Src: {
    thumb: `${key}/frames/01.thumb.deadbeef.webp`,
    mid: `${key}/frames/01.mid.deadbeef.webp`,
    full: `${key}/frames/01.full.deadbeef.webp`,
    zoom: `${key}/frames/01.zoom.deadbeef.webp`,
  },
}
const masters = [{ round: 1, sha256: F_Hash, dimensions: [900, 1200] as [number, number] }]

test("accepts published tier paths for the exact original", () => {
  expect(validateCatalog(key, 1, [frame], masters)).toEqual([{ ...frame, F_Prompt: "" }])
})

test("rejects incomplete or stale catalogs and paths outside a view's published tiers", () => {
  expect(() => validateCatalog(key, 2, [frame], masters)).toThrow(/expected 2/)
  expect(() => validateCatalog(key, 1, [frame], [])).toThrow(/missing from the import register/)
  expect(() => validateCatalog(key, 1, [{ ...frame, F_NatW: 901 }], masters)).toThrow(/original master/)
  expect(() => validateCatalog(key, 1, [{ ...frame, F_Src: { ...frame.F_Src, thumb: "originals/01.png" } }], masters)).toThrow(/invalid published thumb/)
  const withExtra = { ...frame, F_Src: { ...frame.F_Src, original: "originals/01.png" } }
  expect(() => validateCatalog(key, 1, [withExtra], masters)).toThrow(/unexpected tier/)
})

test("legacy Nano Banana catalog frames still require valid dimensions", () => {
  const legacy = { ...frame, F_NatW: 0 }
  expect(() => validateCatalog("hk.nano-banana-pro", 1, [legacy], [])).toThrow(/original master/)
})

// @vitest-environment node
import { describe, expect, it } from "vitest"
import { dhash, dhashDistance, hamming, type Gray } from "./image"

function gray(w: number, h: number, f: (x: number, y: number) => number): Gray {
  const data = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = f(x, y)
  return { data, w, h }
}

const ramp = gray(90, 120, (x, y) => (x * 2 + y) % 256)
const noise = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31
    return s / 2 ** 31
  }
}

describe("dhash", () => {
  it("gives 64 bits, and distance 0 for the same picture", () => {
    expect(dhash(ramp)).toHaveLength(64)
    expect(hamming(dhash(ramp), dhash(ramp))).toBe(0)
  })

  it("tells a picture from its mirror", () => {
    const mirror = gray(90, 120, (x, y) => ((89 - x) * 2 + y) % 256)
    expect(hamming(dhash(ramp), dhash(mirror))).toBeGreaterThan(6)
    expect(dhashDistance(ramp, mirror)).toBeGreaterThan(6)
  })

  it("ignores neighbours that grain flips where both pictures are flat", () => {
    const flat = gray(90, 120, (x) => (x < 45 ? 32 : 240))
    const r = noise(2)
    const grainy = gray(90, 120, (x) => (x < 45 ? 32 : 240) + Math.round((r() - 0.5) * 8))
    expect(dhashDistance(flat, grainy)).toBe(0)
    const other = gray(90, 120, (_, y) => (y < 60 ? 32 : 240))
    expect(dhashDistance(flat, other)).toBeGreaterThan(6)
  })
})

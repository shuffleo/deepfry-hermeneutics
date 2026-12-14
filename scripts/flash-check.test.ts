import { describe, expect, it } from "vitest"
import { FIELD, FlashCheck, fieldsOf, luminance, redness } from "./flash-check"

const W = 682
const H = 512
// 30 captures a second of page time, at whole milliseconds as the @flash spec takes them.
const at = (i: number) => Math.round((i * 1000) / 30)

function frame(fill: (x: number, y: number) => [number, number, number]) {
  const px = new Uint8Array(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [r, g, b] = fill(x, y)
      const i = (y * W + x) * 4
      px[i] = r
      px[i + 1] = g
      px[i + 2] = b
      px[i + 3] = 255
    }
  }
  return px
}

const solid = (c: [number, number, number]) => frame(() => c)
const BLACK = solid([0, 0, 0])
const WHITE = solid([255, 255, 255])

// Alternates two frames, holding each for `hold` captures, for `seconds` of page time from capture `first`.
function alternate(check: FlashCheck, a: Uint8Array, b: Uint8Array, hold: number, seconds = 2, first = 0) {
  for (let i = 0; i < seconds * 30; i++) check.push(Math.floor(i / hold) % 2 ? b : a, at(first + i))
}

describe("the WCAG 2.3.1 flash check", () => {
  it("measures luminance and saturated red on WCAG's sRGB scale", () => {
    expect(luminance(0, 0, 0)).toBe(0)
    expect(luminance(255, 255, 255)).toBeCloseTo(1, 6)
    expect(luminance(255, 0, 0)).toBeCloseTo(0.2126, 4)
    expect(redness(255, 0, 0)).toBeCloseTo(320, 3)
    expect(redness(200, 200, 200)).toBe(0)
    expect(redness(255, 120, 120), "red, but not saturated").toBe(0)
  })

  it("tiles the screen in 341 × 256 fields slid by a quarter, the last flush with each edge", () => {
    const fields = fieldsOf(1440, 900)
    expect(fields[0]).toEqual({ x: 0, y: 0, w: FIELD.w, h: FIELD.h })
    expect(new Set(fields.map((f) => f.x + f.w)).has(1440)).toBe(true)
    expect(new Set(fields.map((f) => f.y + f.h)).has(900)).toBe(true)
    const xs = [...new Set(fields.map((f) => f.x))].sort((a, b) => a - b)
    expect(xs[1]! - xs[0]!).toBe(Math.round(FIELD.w / 4))
    expect(fieldsOf(393, 852).every((f) => f.x >= 0 && f.x + f.w <= 393)).toBe(true)
  })

  it("passes 3 black-white flashes a second and fails 4", () => {
    const three = new FlashCheck(W, H)
    alternate(three, BLACK, WHITE, 5)
    expect(three.report().worst.flashes).toBe(3)
    expect(three.report().pass).toBe(true)

    const four = new FlashCheck(W, H)
    alternate(four, BLACK, WHITE, 4)
    expect(four.report().worst.flashes).toBeGreaterThanOrEqual(4)
    expect(four.report().pass).toBe(false)
  })

  it("ignores a change under 0.1 and a flash whose darker side is 0.80 or brighter", () => {
    const small = new FlashCheck(W, H)
    alternate(small, solid([120, 120, 120]), solid([135, 135, 135]), 1)
    expect(small.report().worst.flashes).toBe(0)

    const bright = new FlashCheck(W, H)
    alternate(bright, solid([235, 235, 235]), WHITE, 1)
    expect(bright.report().worst.flashes).toBe(0)
  })

  it("ignores a flashing area under 25% of every field", () => {
    const check = new FlashCheck(W, H)
    const spot = (on: boolean) => frame((x, y) => (on && x < 80 && y < 80 ? [255, 255, 255] : [0, 0, 0]))
    alternate(check, spot(false), spot(true), 1)
    expect(check.report().worst.flashes).toBe(0)
  })

  it("counts a field's transitions only when a quarter of it moves the same way in the same capture", () => {
    // A wipe that takes ten captures to cross the screen never moves a quarter of any field at once.
    const check = new FlashCheck(W, H)
    const wipe = (on: boolean) =>
      Array.from({ length: 10 }, (_, k) => {
        const edge = ((k + 1) / 10) * W
        return frame((x) => ((x < edge) === on ? [255, 255, 255] : [0, 0, 0]))
      })
    const wipes = [wipe(true), wipe(false)]
    let i = 0
    for (let cycle = 0; cycle < 8; cycle++) {
      for (const f of wipes[cycle % 2]!) check.push(f, at(i++))
    }
    expect(check.report().worst.flashes).toBe(0)
  })

  it("counts a cut that brightens one half of a field and darkens the other as a pair", () => {
    const check = new FlashCheck(W, H)
    const halves = (flip: boolean) => frame((x) => ((x % 200 < 100) !== flip ? [255, 255, 255] : [0, 0, 0]))
    alternate(check, halves(false), halves(true), 3)
    expect(check.report().worst.flashes).toBeGreaterThanOrEqual(4)
  })

  it("fails 4 saturated red flashes a second even with luminance held", () => {
    const red: [number, number, number] = [255, 0, 0]
    const grey = Math.round(255 * (1.055 * 0.2126 ** (1 / 2.4) - 0.055))
    expect(Math.abs(luminance(grey, grey, grey) - luminance(...red))).toBeLessThan(0.01)
    const check = new FlashCheck(W, H)
    alternate(check, solid(red), solid([grey, grey, grey]), 4)
    const r = check.report()
    expect(r.worst.flashes, "luminance alone").toBeLessThanOrEqual(3)
    expect(r.worst.red).toBeGreaterThanOrEqual(4)
    expect(r.pass).toBe(false)
  })

  it("reports each field's worst second with when it starts", () => {
    const check = new FlashCheck(W, H)
    for (let i = 0; i < 30; i++) check.push(BLACK, at(i))
    alternate(check, BLACK, WHITE, 2, 1, 30)
    const r = check.report()
    expect(r.fields.length).toBe(fieldsOf(W, H).length)
    expect(r.worst.flashes).toBeGreaterThan(3)
    expect(r.worst.from).toBeGreaterThanOrEqual(1000)
    expect(r.worst.from).toBeLessThan(2000)
  })
})

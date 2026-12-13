import { describe, expect, it } from "vitest"
import { createFrameMeter } from "./meter"

const at60 = (n: number, from = 0) => Array.from({ length: n }, (_, i) => from + (i * 1000) / 60)

describe("the missed-frame count behind DROP", () => {
  it("counts the display frames a late frame skipped over", () => {
    const meter = createFrameMeter()
    for (const t of at60(10)) meter.frame(t)
    expect(meter.dropped()).toBe(0)
    // 50 ms after the last frame: two frames never drew.
    meter.frame((9 * 1000) / 60 + 50)
    expect(meter.dropped()).toBe(2)
  })

  it("reads the display's own rate, so a 120 Hz screen counts a 60 Hz frame as one miss", () => {
    const meter = createFrameMeter()
    for (let i = 0; i < 10; i++) meter.frame((i * 1000) / 120)
    meter.frame((9 * 1000) / 120 + 1000 / 60)
    expect(meter.dropped()).toBe(1)
  })

  it("ignores the time between a pause and the next play", () => {
    const meter = createFrameMeter()
    for (const t of at60(5)) meter.frame(t)
    meter.pause()
    for (const t of at60(5, 5000)) meter.frame(t)
    expect(meter.dropped()).toBe(0)
  })
})

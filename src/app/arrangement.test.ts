import { describe, expect, it } from "vitest"
import { DEFAULTS } from "@/settings/file"
import { arrangementOf, deviceOf, type Pointer } from "./arrangement"

// The sheet's chart is the mini chart, there at any height while panel.phoneChart is on.
const sheetChart = DEFAULTS["panel.phoneChart"]

describe("arrangementOf", () => {
  it.each<[string, number, number, Pointer, number, string, string, boolean]>([
    ["iPhone 16", 393, 659, "coarse", 393, "sheet", "phone", sheetChart],
    ["iPhone 16 landscape", 734, 343, "coarse", 393, "split", "phone", false],
    ["iPad Pro 11", 834, 1194, "coarse", 834, "sheet", "tablet", sheetChart],
    ["iPad Pro 11 landscape", 1194, 834, "coarse", 834, "split", "tablet", true],
    ["a 1440 × 900 desktop", 1440, 900, "fine", 900, "split", "desktop", true],
    ["a 1024 × 768 desktop", 1024, 768, "fine", 768, "split", "desktop", true],
    ["a 1920 × 1080 desktop", 1920, 1080, "fine", 1080, "split", "desktop", true],
    ["a 1280 × 560 desktop", 1280, 560, "fine", 560, "split", "desktop", false],
    ["a narrow desktop window", 640, 900, "fine", 900, "sheet", "desktop", sheetChart],
  ])("puts %s (%i × %i, %s pointer) in the %s arrangement on a %s, chart %s", (_, width, height, pointer, shortest, layout, device, chart) => {
    expect(arrangementOf({ width, height }, pointer, shortest, DEFAULTS)).toEqual({ layout, device, pointer, chart })
  })

  it("splits from layout.splitMinW and layout.splitMinAspect", () => {
    const w = DEFAULTS["layout.splitMinW"]
    const a = DEFAULTS["layout.splitMinAspect"]
    expect(arrangementOf({ width: w - 1, height: 300 }, "fine", 900, DEFAULTS).layout).toBe("sheet")
    expect(arrangementOf({ width: w, height: 300 }, "fine", 900, DEFAULTS).layout).toBe("split")
    expect(arrangementOf({ width: 1000, height: Math.floor(1000 / a) + 1 }, "fine", 900, DEFAULTS).layout).toBe("sheet")
    expect(arrangementOf({ width: 1000, height: Math.floor(1000 / a) }, "fine", 900, DEFAULTS).layout).toBe("split")
  })

  it("shows the chart in the split arrangement from layout.chartMinH, and in the sheet with panel.phoneChart at any height", () => {
    const h = DEFAULTS["layout.chartMinH"]
    expect(arrangementOf({ width: 1400, height: h }, "fine", 900, DEFAULTS).chart).toBe(true)
    expect(arrangementOf({ width: 1400, height: h - 1 }, "fine", 900, DEFAULTS).chart).toBe(false)
    expect(arrangementOf({ width: 393, height: 659 }, "coarse", 393, DEFAULTS).chart).toBe(DEFAULTS["panel.phoneChart"])
    for (const on of [true, false]) {
      for (const height of [h - 100, 659]) expect(arrangementOf({ width: 393, height }, "coarse", 393, { ...DEFAULTS, "panel.phoneChart": on }).chart).toBe(on)
    }
  })
})

describe("deviceOf", () => {
  it("is a desktop with a fine pointer, and a tablet with a coarse one on a screen 600 px or more on its shortest side", () => {
    expect(deviceOf("fine", 320)).toBe("desktop")
    expect(deviceOf("coarse", 599)).toBe("phone")
    expect(deviceOf("coarse", 600)).toBe("tablet")
  })
})

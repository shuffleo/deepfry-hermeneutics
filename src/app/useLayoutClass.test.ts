import { describe, expect, it } from "vitest"
import { DEFAULTS } from "@/settings/file"
import { layoutClass, timelineMode, type Pointer } from "./useLayoutClass"

describe("layoutClass", () => {
  it.each<[string, number, number, Pointer, string]>([
    ["iPhone 16", 393, 659, "coarse", "phone"],
    ["iPhone 16 landscape", 734, 343, "coarse", "short"],
    ["iPad Pro 11", 834, 1194, "coarse", "tablet"],
    ["iPad Pro 11 landscape", 1194, 834, "coarse", "tablet"],
    ["a 1440 × 900 desktop", 1440, 900, "fine", "desktop"],
    ["a 1024 × 768 desktop", 1024, 768, "fine", "desktop"],
    ["a 1920 × 1080 desktop", 1920, 1080, "fine", "desktop"],
  ])("puts %s (%i × %i, %s pointer) in the %s layout", (_, width, height, pointer, expected) => {
    expect(layoutClass({ width, height }, pointer, DEFAULTS)).toBe(expected)
  })

  it("reads its breakpoints from the registry", () => {
    const w = DEFAULTS["layout.phoneMaxW"]
    const h = DEFAULTS["layout.shortMaxH"]
    expect(layoutClass({ width: w - 1, height: 900 }, "fine", DEFAULTS)).toBe("phone")
    expect(layoutClass({ width: w, height: 900 }, "fine", DEFAULTS)).toBe("desktop")
    expect(layoutClass({ width: 1000, height: h - 1 }, "coarse", DEFAULTS)).toBe("short")
    expect(layoutClass({ width: 1000, height: h }, "coarse", DEFAULTS)).toBe("tablet")
    expect(layoutClass({ width: 834, height: 1194 }, "coarse", { ...DEFAULTS, "layout.phoneMaxW": 900 })).toBe("phone")
    expect(layoutClass({ width: 1440, height: 900 }, "fine", { ...DEFAULTS, "layout.shortMaxH": 1000 })).toBe("short")
  })

  it("keeps a narrow, low app in the phone layout", () => {
    expect(layoutClass({ width: 568, height: 320 }, "coarse", DEFAULTS)).toBe("phone")
  })
})

describe("timelineMode", () => {
  it("follows the pointer in auto: the strip for fine, the reel for coarse", () => {
    expect(timelineMode("desktop", "fine", "auto", "filmstrip")).toBe("strip")
    expect(timelineMode("tablet", "coarse", "auto", "filmstrip")).toBe("reel")
    expect(timelineMode("short", "coarse", "auto", "filmstrip")).toBe("reel")
    expect(timelineMode("short", "fine", "auto", "filmstrip")).toBe("strip")
  })

  it("lets the setting force either mode off phones", () => {
    expect(timelineMode("desktop", "fine", "reel", "filmstrip")).toBe("reel")
    expect(timelineMode("tablet", "coarse", "strip", "filmstrip")).toBe("strip")
  })

  it("always gives phones the reel", () => {
    expect(timelineMode("phone", "fine", "auto", "filmstrip")).toBe("reel")
    expect(timelineMode("phone", "fine", "strip", "filmstrip")).toBe("reel")
  })

  it("puts the page wheel in the filmstrip's place on every layout when timeline.kind asks for it", () => {
    for (const layout of ["phone", "tablet", "desktop", "short"] as const) {
      for (const mode of ["auto", "strip", "reel"] as const) expect(timelineMode(layout, "fine", mode, "pagewheel")).toBe("pagewheel")
    }
  })
})

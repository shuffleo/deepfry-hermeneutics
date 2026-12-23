import { describe, expect, it } from "vitest"
import { DEFAULTS } from "@/settings/file"
import { WIRED } from "@/settings/wired"
import { rows } from "@/settings/rows/vcr"
import { blendVcr, OFF, profileOf, vcrMode } from "./vcrProfile"

describe("VCR profiles", () => {
  it("uses exactly the three requested peak profiles", () => {
    const shared = { rollMs: 1000, vignette: 1, scanlines: 0, tracking: 300 }
    expect(profileOf(DEFAULTS, "idle")).toEqual({ ...shared, roll: 0, opacity: .1, age: 10, wobble: 0, snow: 0, blur: 0 })
    expect(profileOf(DEFAULTS, "switch")).toEqual({ ...shared, roll: 1, opacity: .6, age: 60, wobble: 1, snow: .22, blur: 12 })
    expect(profileOf(DEFAULTS, "shuttle")).toEqual({ ...shared, roll: 0, opacity: .3, age: 30, wobble: 1, snow: 0, blur: 0 })
  })
  it("prioritises switching over a held arrow; a single step remains regular", () => {
    expect(vcrMode(false, false)).toBe("idle")
    expect(vcrMode(false, true)).toBe("shuttle")
    expect(vcrMode(true, false)).toBe("switch")
    expect(vcrMode(true, true)).toBe("switch")
  })
  it("eases continuously and can recover from an interrupted transition", () => {
    const idle = profileOf(DEFAULTS, "idle")
    const peak = profileOf(DEFAULTS, "switch")
    const ease = DEFAULTS["vcr.ease"]
    const mid = blendVcr(idle, peak, 100, 260, ease)
    expect(mid.blur).toBeGreaterThan(0)
    expect(mid.blur).toBeLessThan(12)
    expect(blendVcr(idle, peak, 260, 260, ease)).toEqual(peak)
    expect(blendVcr(mid, idle, 0, 420, ease)).toEqual(mid)
    expect(blendVcr(mid, idle, 420, 420, ease)).toEqual(idle)
  })
  it("supports the master toggle, every state toggle and reduced motion", () => {
    expect(profileOf({ ...DEFAULTS, "vcr.enabled": false }, "switch")).toEqual(OFF)
    expect(profileOf({ ...DEFAULTS, "vcr.switch.trackingEnabled": false, "vcr.switch.snow": false, "vcr.switch.scanlines": true }, "switch")).toMatchObject({ opacity: 0, snow: 0, scanlines: 1 })
    expect(profileOf({ ...DEFAULTS, "vcr.switch.snowOpacity": 1 }, "switch", true)).toMatchObject({ roll: 0, wobble: 0, snow: .3 })
    for (const k of Object.keys(rows)) expect(WIRED.has(k as keyof typeof rows), k).toBe(true)
  })
})

import { describe, expect, it } from "vitest"
import { DEFAULTS } from "@/settings/file"
import { seamAt, seamMix } from "./seam"

describe("the seam at each clip boundary (MD4)", () => {
  it("cuts where the boundary scores at or over seam.cutSsim", () => {
    expect(seamAt(0.92, DEFAULTS)).toEqual({ kind: "cut" })
    expect(seamAt(0.99, DEFAULTS)).toEqual({ kind: "cut" })
  })

  it("crossfades for seam.fadeMs where it scores under", () => {
    expect(seamAt(0.91, DEFAULTS)).toEqual({ kind: "fade", ms: 80 })
  })

  it("crossfades where the boundary has no score yet", () => {
    expect(seamAt(undefined, DEFAULTS)).toEqual({ kind: "fade", ms: 80 })
  })

  it("blends the incoming clip in linearly over the fade", () => {
    const fade = { kind: "fade", ms: 80 } as const
    expect(seamMix(fade, 0)).toBe(0)
    expect(seamMix(fade, 40)).toBe(0.5)
    expect(seamMix(fade, 80)).toBe(1)
    expect(seamMix(fade, 500)).toBe(1)
    expect(seamMix({ kind: "cut" }, 0)).toBe(1)
  })
})

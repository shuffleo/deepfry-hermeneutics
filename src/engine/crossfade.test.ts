import { describe, expect, it } from "vitest"
import { cubicBezier } from "@/model/ease"
import { round } from "@/model/types"
import { DEFAULTS } from "@/settings/file"
import { MAX_LAYERS, done, fadeTo, sharesAt, still, type Crossfade } from "./crossfade"

const ease = cubicBezier(DEFAULTS["image.ease"])
const linear = (t: number) => t
const fadeMs = DEFAULTS["image.fadeMs"]

describe("the crossfade", () => {
  it("shows one still at full weight until the target changes", () => {
    const c = still(round(3))
    expect(sharesAt(c, 0, ease)).toEqual([{ round: 3, weight: 1 }])
    expect(fadeTo(c, round(3), 100, fadeMs, ease)).toBe(c)
  })

  it("mixes the frame on screen into the target over image.fadeMs, half and half at the midpoint of the default ease", () => {
    const c = fadeTo(still(round(2)), round(3), 1000, fadeMs, ease)
    expect(sharesAt(c, 1000, ease)).toEqual([
      { round: 2, weight: 1 },
      { round: 3, weight: 0 },
    ])
    const mid = sharesAt(c, 1000 + fadeMs / 2, ease)
    expect(mid.map((s) => s.round)).toEqual([2, 3])
    expect(mid[1]!.weight).toBeCloseTo(0.5, 6)
    expect(done(c, 1000 + fadeMs - 1)).toBe(false)
    expect(done(c, 1000 + fadeMs)).toBe(true)
    expect(sharesAt(c, 1000 + fadeMs, ease)).toEqual([{ round: 3, weight: 1 }])
  })

  it("retargets a seek mid-crossfade from the mix on screen, with no jump in what shows", () => {
    const first = fadeTo(still(round(2)), round(3), 0, 100, linear)
    const before = sharesAt(first, 40, linear)
    const second = fadeTo(first, round(37), 40, 100, linear)
    const after = sharesAt(second, 40, linear)
    expect(after.filter((s) => s.weight > 0)).toEqual(before)
    expect(after.at(-1)).toEqual({ round: 37, weight: 0 })

    const mid = sharesAt(second, 90, linear)
    expect(mid).toEqual([
      { round: 2, weight: 0.3 },
      { round: 3, weight: 0.2 },
      { round: 37, weight: 0.5 },
    ])
    expect(sharesAt(second, 140, linear)).toEqual([{ round: 37, weight: 1 }])
  })

  it("keeps a frame that was fading out when a seek sends the stage back to it", () => {
    const first = fadeTo(still(round(2)), round(3), 0, 100, linear)
    const back = fadeTo(first, round(2), 50, 100, linear)
    const shares = sharesAt(back, 100, linear)
    expect(shares.map((s) => s.round)).toEqual([3, 2])
    expect(shares.reduce((sum, s) => sum + s.weight, 0)).toBeCloseTo(1, 9)
    expect(shares[1]!.weight).toBeCloseTo(0.75, 9)
  })

  it(`mixes at most ${MAX_LAYERS} stills, dropping the faintest when seeks pile up`, () => {
    let c: Crossfade = still(round(1))
    for (let r = 2; r <= 9; r++) {
      c = fadeTo(c, round(r), r * 10, 100, linear)
      const shares = sharesAt(c, r * 10 + 5, linear)
      expect(shares.length).toBeLessThanOrEqual(MAX_LAYERS)
      expect(shares.reduce((sum, s) => sum + s.weight, 0)).toBeCloseTo(1, 9)
      expect(shares.at(-1)!.round).toBe(r)
    }
  })

  it("cuts when the crossfade has no length", () => {
    expect(fadeTo(still(round(2)), round(9), 0, 0, linear)).toEqual(still(round(9)))
  })
})

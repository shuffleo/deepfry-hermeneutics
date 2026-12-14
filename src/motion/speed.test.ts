import { DEFAULTS } from "@/settings/file"
import { GLIDE_TURNS_PER_S, glideStep, smearOf, speedOf, warpOf } from "./speed"

const FROM = DEFAULTS["intro.speedFrom"]
const TOP = 1000 / DEFAULTS["intro.minIntervalMs"]
const ON = { on: true, from: FROM, topPace: TOP }
const WARP = { stretchMax: DEFAULTS["intro.stretchMax"], leanMax: DEFAULTS["intro.leanMax"] }

describe("speed (IN21)", () => {
  it("reads round 5, stretch 1.06 and lean 2° from the registry", () => {
    expect([FROM, WARP.stretchMax, WARP.leanMax]).toEqual([5, 1.06, 2])
  })

  it("is 0 below intro.speedFrom, whatever the pace, and rises with the ramp's pace from it", () => {
    for (let r = 1; r < FROM; r++) expect(speedOf(r, TOP, ON), `round ${r}`).toBe(0)
    const paces = [0.4, 1, 2, 3, 4, TOP]
    const speeds = paces.map((p) => speedOf(FROM, p, ON))
    speeds.slice(1).forEach((s, i) => expect(s, `pace ${paces[i + 1]}`).toBeGreaterThan(speeds[i]!))
    expect(speedOf(FROM, TOP, ON)).toBe(1)
    expect(speedOf(50, TOP * 2, ON)).toBe(1)
  })

  it("smears the images by opacity with the thread's own speed, fully from a turn a second", () => {
    expect(smearOf(0, ON)).toBe(0)
    expect(smearOf(0.5, ON)).toBeCloseTo(0.5)
    expect(smearOf(-0.5, ON)).toBeCloseTo(0.5)
    expect(smearOf(GLIDE_TURNS_PER_S, ON)).toBe(1)
  })

  it("stretches up to intro.stretchMax and leans up to intro.leanMax at full speed, and not at all at rest", () => {
    expect(warpOf(0, WARP)).toEqual({ scaleY: 1, skewY: -0 })
    expect(warpOf(1, WARP)).toEqual({ scaleY: WARP.stretchMax, skewY: -WARP.leanMax })
    expect(warpOf(2, WARP)).toEqual(warpOf(1, WARP))
    expect(warpOf(0.5, WARP).scaleY).toBeCloseTo(1 + (WARP.stretchMax - 1) / 2)
  })

  it("DL12 off and reduced motion restore the plain thread: no speed, no smear, no warp", () => {
    const off = { ...ON, on: false }
    for (const r of [FROM, 20, 50]) expect(speedOf(r, TOP, off)).toBe(0)
    expect(smearOf(GLIDE_TURNS_PER_S, off)).toBe(0)
    expect(warpOf(speedOf(50, TOP, off), WARP)).toEqual({ scaleY: 1, skewY: -0 })
  })

  it("glides at most GLIDE_TURNS_PER_S, and skips a whole turn when more than one behind", () => {
    const frame = 1000 / 60
    expect(glideStep(3, 4, frame)).toEqual({ at: 3 + GLIDE_TURNS_PER_S / 60, skipped: false })
    expect(glideStep(3.99, 4, frame)).toEqual({ at: 4, skipped: false })
    const skip = glideStep(3, 5.5, frame)
    expect(skip.skipped).toBe(true)
    expect(skip.at).toBeCloseTo(5 + GLIDE_TURNS_PER_S / 60)
    // At IN12's floor a round comes every 200 ms: the glide keeps within a turn of the newest and never runs faster.
    let at = 7
    let target = 7
    let most = 0
    for (let t = 0; t < 10_000; t += frame) {
      if (Math.floor(t / 200) !== Math.floor((t - frame) / 200)) target++
      const next = glideStep(at, target, frame)
      if (!next.skipped) most = Math.max(most, ((next.at - at) * 1000) / frame)
      at = next.at
      expect(target - at).toBeLessThanOrEqual(1 + 1e-9)
    }
    expect(most).toBeLessThanOrEqual(GLIDE_TURNS_PER_S + 1e-9)
  })
})

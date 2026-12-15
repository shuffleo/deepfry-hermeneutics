import { DEFAULTS } from "@/settings/file"
import { GLIDE, GLIDE_TURNS_PER_S, glideStep, scrollCap, smearOf, speedOf, warpOf } from "./speed"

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

  it("glides into the next turn from rest and comes to rest on it, never faster than GLIDE_TURNS_PER_S", () => {
    const frame = 1000 / 60
    let g = { at: 4, speed: 0 }
    const speeds: number[] = []
    for (let t = 0; t < 3000 && g.at < 5; t += frame) {
      const next = glideStep(g, 5, frame)
      expect(next.skipped).toBe(0)
      speeds.push(((next.glide.at - g.at) * 1000) / frame)
      g = next.glide
    }
    expect(g).toEqual({ at: 5, speed: 0 })
    expect(speeds[0]).toBeLessThanOrEqual(GLIDE.accel * (frame / 1000) + 1e-9)
    expect(Math.max(...speeds)).toBeLessThanOrEqual(GLIDE_TURNS_PER_S + 1e-9)
    expect(speeds.length * frame, "a turn takes about half a second").toBeLessThan(1000)
  })

  it("raises the scroll speed with the send rate without exceeding the flash-limited ceiling", () => {
    expect(scrollCap(0.7, 1)).toBeLessThan(scrollCap(1.5, 1))
    expect(scrollCap(1.5, 0.5)).toBeLessThan(scrollCap(1.5, 1))
    expect(scrollCap(5, 2)).toBe(GLIDE_TURNS_PER_S)
  })

  it("skips whole turns when more than one behind, and keeps within a turn of the fastest rounds", () => {
    const frame = 1000 / 60
    const skip = glideStep({ at: 3, speed: GLIDE_TURNS_PER_S }, 5.5, frame)
    expect(skip.skipped).toBe(2)
    expect(skip.glide.at).toBeCloseTo(5 + GLIDE_TURNS_PER_S / 60)
    // At IN12's floor a round comes every 200 ms.
    let g = { at: 7, speed: 0 }
    let target = 7
    let most = 0
    for (let t = 0; t < 10_000; t += frame) {
      if (Math.floor(t / 200) !== Math.floor((t - frame) / 200)) target++
      const next = glideStep(g, target, frame)
      most = Math.max(most, ((next.glide.at - g.at - next.skipped) * 1000) / frame)
      g = next.glide
      expect(target - g.at).toBeLessThanOrEqual(1 + 1e-9)
    }
    expect(most).toBeLessThanOrEqual(GLIDE_TURNS_PER_S + 1e-9)
  })
})

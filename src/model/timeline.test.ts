import { describe, expect, it } from "vitest"
import { axisOf, anchorOfAxis, formatAnchor, parseAnchor } from "./anchor"
import { DEFAULTS } from "../settings/file.ts"
import { hkManifest, hkTimeline } from "./fixtures"
import {
  anchorAt,
  buildTimeline,
  MIN_FRAME_MS,
  formatTime,
  frameNumber,
  frameText,
  msOf,
  nearestFrame,
  nextFrame,
  prevFrame,
  scrubDuration,
  timecode,
} from "./timeline"
import { ms, round, type Anchor } from "./types"

const at = (r: number, pos = 0): Anchor => ({ round: round(r), pos })

describe("buildTimeline", () => {
  it("puts frame 50 of HK at 49 000 ms with the committed play.frameMs (TR7)", () => {
    const tl = buildTimeline(hkManifest.view.V_Rounds, DEFAULTS["play.frameMs"])
    expect(msOf(tl, at(50))).toBe(49_000)
    expect(tl.total).toBe(49_000)
    expect(tl).toEqual(hkTimeline)
  })

  it("holds every frame for play.frameMs, and never for less than 500 ms", () => {
    expect(MIN_FRAME_MS).toBe(500)
    expect(buildTimeline(5, 1200).starts).toEqual([0, 1200, 2400, 3600, 4800])
    expect(buildTimeline(5, 499).starts).toEqual([0, 500, 1000, 1500, 2000])
    expect(buildTimeline(5, 0).starts).toEqual(buildTimeline(5, MIN_FRAME_MS).starts)
  })

  it("resolves positions through a frame's hold", () => {
    const tl = buildTimeline(5, 2000)
    expect(msOf(tl, at(2, 0.5))).toBe(3000)
    expect(anchorAt(tl, ms(3000))).toEqual(at(2, 0.5))
    expect(anchorAt(tl, ms(8000))).toEqual(at(5))
    expect(anchorAt(tl, ms(0))).toEqual(at(1))
  })

  it("rejects a timeline with no frames or part of one", () => {
    expect(() => buildTimeline(0, 1000)).toThrow()
    expect(() => buildTimeline(2.5, 1000)).toThrow()
  })
})

describe("frame stepping", () => {
  const tl = buildTimeline(5, 2000)
  const tol = 1000 / 24

  it("goes to the neighbouring frames from partway through a hold", () => {
    expect(nextFrame(tl, ms(3000))).toBe(3)
    expect(prevFrame(tl, ms(3000))).toBe(2)
  })

  it("treats a playhead within 1/24 s of a frame as on it", () => {
    expect(prevFrame(tl, ms(2000 + tol - 1))).toBe(1)
    expect(nextFrame(tl, ms(4000 - tol + 1))).toBe(4)
  })

  it("clamps at both ends", () => {
    expect(prevFrame(tl, ms(0))).toBe(1)
    expect(nextFrame(tl, ms(8000))).toBe(5)
  })

  it("sends a tie at the midpoint forward", () => {
    expect(nearestFrame(tl, ms(3000))).toBe(3)
    expect(nearestFrame(tl, ms(2999))).toBe(2)
    expect(nearestFrame(hkTimeline, ms(500))).toBe(2)
  })
})

describe("anchors", () => {
  it("formats on a frame and between frames", () => {
    expect(formatAnchor(at(7))).toBe("R07")
    expect(formatAnchor(at(7, 0.5))).toBe("R07+0.50")
    expect(formatAnchor(at(123, 0.25))).toBe("R123+0.25")
  })

  it("round-trips through text", () => {
    for (let r = 1; r <= 50; r++) {
      for (const pos of [0, 0.01, 0.29, 0.5, 0.99]) {
        const a = at(r, pos)
        expect(parseAnchor(formatAnchor(a))).toEqual(a)
      }
    }
  })

  it("rejects malformed text", () => {
    for (const text of ["", "7", "R7", "R00", "R07+1.00", "R07+0.5", "R07-0.50", "r07"]) {
      expect(() => parseAnchor(text), text).toThrow()
    }
  })

  it("maps the frame axis both ways", () => {
    expect(axisOf(at(7, 0.5))).toBe(6.5)
    expect(anchorOfAxis(6.5)).toEqual(at(7, 0.5))
    expect(anchorOfAxis(0)).toEqual(at(1))
  })
})

describe("readouts", () => {
  const hk = hkTimeline

  it("prints the timecode the transport shows", () => {
    expect(timecode(hk, ms(6000))).toBe("R07 · 0:06.0")
    expect(timecode(hk, ms(6500))).toBe("R07+0.50 · 0:06.5")
    expect(formatTime(ms(147_000))).toBe("2:27.0")
  })

  it("shows the round under the playhead on the LCD", () => {
    for (const t of [6000, 6500, 6999]) expect(frameNumber(hk, ms(t))).toBe("07")
    expect(frameNumber(hk, ms(7000))).toBe("08")
    expect(frameNumber(buildTimeline(120, 1000), ms(0))).toBe("001")
  })

  it("reads the playhead as the frame and the time", () => {
    expect(frameText(hk, ms(0))).toBe("Frame 1 of 50, 0:00.0")
    expect(frameText(hk, ms(6000))).toBe("Frame 7 of 50, 0:06.0")
    expect(frameText(hk, ms(6500))).toBe("Frame 7 of 50, 0:06.5")
  })

  it("can step and seek through a series with more than 99 rounds", () => {
    const tl = buildTimeline(120, 1000)
    expect(nextFrame(tl, ms(98_000))).toBe(100)
    expect(msOf(tl, parseAnchor("R120"))).toBe(119_000)
    expect(anchorAt(tl, tl.total)).toEqual(at(120))
    expect(frameText(tl, tl.total)).toBe("Frame 120 of 120, 1:59.0")
  })
})

describe("scrubDuration", () => {
  const defaults = { tapBaseMs: 200, tapPerFrameMs: 10, tapMaxMs: 700 }

  it("adds a cost per frame crossed and caps it", () => {
    expect(scrubDuration(defaults, 7, 8)).toBe(210)
    expect(scrubDuration(defaults, 1, 50)).toBe(690)
    expect(scrubDuration(defaults, 50, 1)).toBe(690)
    expect(scrubDuration({ ...defaults, tapPerFrameMs: 20 }, 1, 50)).toBe(700)
  })
})

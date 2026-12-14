import { describe, expect, it } from "vitest"
import { axisOf, anchorOfAxis, formatAnchor, parseAnchor } from "./anchor"
import { evenTransitions, hkTransitions, landscapeTransitions } from "./fixtures"
import {
  anchorAt,
  buildTimeline,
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
  it("puts frame 50 of HK at 147 000 ms", () => {
    const tl = buildTimeline(hkTransitions)
    expect(msOf(tl, at(50))).toBe(147_000)
    expect(tl.total).toBe(147_000)
  })

  it("keeps anchors on their pictures when one transition is re-timed", () => {
    const before = buildTimeline(hkTransitions)
    const retimed = hkTransitions.map((t) => (t.T_From === 4 ? { ...t, T_Ms: ms(5000) } : t))
    const after = buildTimeline(retimed)
    expect(msOf(after, at(7))).toBe(after.starts[6])
    for (let r = 1; r <= 4; r++) expect(msOf(after, at(r))).toBe(msOf(before, at(r)))
    for (let r = 5; r <= 50; r++) expect(msOf(after, at(r)) - msOf(before, at(r))).toBe(2000)
  })

  it("resolves positions through a transition by that transition's own length", () => {
    const tl = buildTimeline(landscapeTransitions)
    expect(tl.starts).toEqual([0, 2000, 7000, 8000, 12000])
    expect(msOf(tl, at(2, 0.5))).toBe(4500)
    expect(anchorAt(tl, ms(4500))).toEqual(at(2, 0.5))
    expect(anchorAt(tl, ms(12000))).toEqual(at(5))
    expect(anchorAt(tl, ms(0))).toEqual(at(1))
  })

  it("rejects transitions out of order", () => {
    expect(() => buildTimeline([{ T_From: round(2), T_Ms: ms(1000) }])).toThrow()
  })
})

describe("frame stepping", () => {
  const tl = buildTimeline(landscapeTransitions)
  const tol = 1000 / 24

  it("goes to the neighbouring frames from mid-transition", () => {
    expect(nextFrame(tl, ms(4500))).toBe(3)
    expect(prevFrame(tl, ms(4500))).toBe(2)
  })

  it("treats a playhead within one video frame of a frame as on it", () => {
    expect(prevFrame(tl, ms(2000 + tol - 1))).toBe(1)
    expect(nextFrame(tl, ms(7000 - tol + 1))).toBe(4)
  })

  it("clamps at both ends", () => {
    expect(prevFrame(tl, ms(0))).toBe(1)
    expect(nextFrame(tl, ms(12000))).toBe(5)
  })

  it("sends a tie at the midpoint forward", () => {
    expect(nearestFrame(tl, ms(4500))).toBe(3)
    expect(nearestFrame(tl, ms(4499))).toBe(2)
    expect(nearestFrame(buildTimeline(hkTransitions), ms(1500))).toBe(2)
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
  const hk = buildTimeline(hkTransitions)

  it("prints the timecode the transport shows", () => {
    expect(timecode(hk, ms(18_000))).toBe("R07 · 0:18.0")
    expect(timecode(hk, ms(19_500))).toBe("R07+0.50 · 0:19.5")
    expect(formatTime(ms(147_000))).toBe("2:27.0")
  })

  it("shows the round under the playhead on the LCD", () => {
    for (const t of [18_000, 19_500, 20_999]) expect(frameNumber(hk, ms(t))).toBe("07")
    expect(frameNumber(hk, ms(21_000))).toBe("08")
    expect(frameNumber(buildTimeline(evenTransitions(120, 1000)), ms(0))).toBe("001")
  })

  it("reads the timeline's value as the frame and the time", () => {
    expect(frameText(hk, ms(0))).toBe("Frame 1 of 50, 0:00.0")
    expect(frameText(hk, ms(18_000))).toBe("Frame 7 of 50, 0:18.0")
    expect(frameText(hk, ms(19_500))).toBe("Frame 7 of 50, 0:19.5")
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

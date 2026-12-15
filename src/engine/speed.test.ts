import { describe, expect, it } from "vitest"
import { ms } from "@/model/types"
import { createSpeed, shownAt } from "./speed"

describe("what the stage shows", () => {
  const paused = { tag: "paused", at: ms(9000) } as const
  const leave = { leave: "fade", leaveMs: 120, ease: [0, 0, 1, 1] } as const

  it("shows the playhead, and the skim over it while the demo strip has one", () => {
    expect(shownAt({ state: paused, at: ms(9000) }, leave, 0)).toBe(9000)
    expect(shownAt({ state: paused, at: ms(9000), skim: { tag: "on", at: ms(30_000) } }, leave, 0)).toBe(30_000)
    expect(shownAt({ state: paused, at: ms(9000), skim: { tag: "leaving", from: ms(30_000), startedAt: 0 } }, leave, 60)).toBe(9000)
  })

  it("scrubs back from the skim to the playhead over skim.leaveMs when skim.leave is scrub", () => {
    const snap = { state: paused, at: ms(9000), skim: { tag: "leaving", from: ms(30_000), startedAt: 100 } } as const
    const scrub = { ...leave, leave: "scrub" } as const
    expect(shownAt(snap, scrub, 100)).toBe(30_000)
    expect(shownAt(snap, scrub, 160)).toBe(19_500)
    expect(shownAt(snap, scrub, 220)).toBe(9000)
  })

  it("measures how fast the shown position crosses frames over the last 100 ms (TL5)", () => {
    const speed = createSpeed()
    expect(speed(0, 0)).toBe(0)
    expect(speed(50, 1)).toBe(20)
    expect(speed(100, 2)).toBe(20)
    expect(speed(150, 2)).toBe(10)
    expect(speed(400, 2)).toBe(0)
  })
})

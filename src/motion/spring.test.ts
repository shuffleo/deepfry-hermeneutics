import { DEFAULTS } from "@/settings/file"
import { settleMs, stepSpring, type SpringState } from "./spring"

const IN15 = { damping: DEFAULTS["intro.tickerDamping"], stiffness: DEFAULTS["intro.tickerStiffness"] }
const FRAME = 1000 / 60

describe("spring", () => {
  it("IN15 is Magic UI's number-ticker spring: damping 60, stiffness 100", () => {
    expect(IN15).toEqual({ damping: 60, stiffness: 100 })
  })

  it("rests on its target within its settle time and never passes it, overdamped", () => {
    const ms = settleMs(IN15)
    expect(ms).toBeGreaterThan(0)
    let s: SpringState = { x: 0, v: 0 }
    let most = 0
    for (let t = 0; t < ms; t += FRAME) {
      s = stepSpring(s, 1, FRAME, IN15)
      most = Math.max(most, s.x)
    }
    expect(s).toEqual({ x: 1, v: 0 })
    expect(most).toBeLessThanOrEqual(1)
  })

  it("reaches each new round within its settle time when the rounds come slower than that", () => {
    const ms = settleMs(IN15)
    let s: SpringState = { x: 1, v: 0 }
    for (let round = 2; round <= 6; round++) {
      for (let t = 0; t < ms; t += FRAME) s = stepSpring(s, round, FRAME, IN15)
      expect(s, `round ${round}`).toEqual({ x: round, v: 0 })
    }
  })

  it("runs behind the fast rounds, never past them, and rests on round 50 within the settle time of the run", () => {
    const ms = settleMs(IN15, 49)
    for (const everyMs of [900, 500, 200]) {
      let s: SpringState = { x: 1, v: 0 }
      let t = 0
      for (let round = 2; round <= 50; round++) {
        for (const end = t + everyMs; t < end; t += FRAME) s = stepSpring(s, round, FRAME, IN15)
        expect(s.x, `every ${everyMs} ms, round ${round}`).toBeLessThanOrEqual(round)
      }
      for (const end = t + ms; t < end; t += FRAME) s = stepSpring(s, 50, FRAME, IN15)
      expect(s, `every ${everyMs} ms`).toEqual({ x: 50, v: 0 })
    }
  })

  it("shows each new round within the settle time of one step", () => {
    const ms = settleMs(IN15)
    let s: SpringState = { x: 6, v: 0 }
    let shown = 0
    for (let t = 0; t <= ms; t += FRAME) {
      s = stepSpring(s, 7, FRAME, IN15)
      if (Math.round(s.x) === 7 && !shown) shown = t
    }
    expect(shown).toBeGreaterThan(0)
    expect(shown).toBeLessThan(ms)
  })

  it("stays stable at the stiffest spring the pane allows, and steps by any frame length", () => {
    const stiff = { damping: 1, stiffness: 1000 }
    let s: SpringState = { x: 0, v: 0 }
    for (let i = 0; i < 600; i++) s = stepSpring(s, 1, 33, stiff)
    expect(Math.abs(s.x - 1)).toBeLessThan(0.01)
    expect(stepSpring({ x: 0, v: 0 }, 1, 0, IN15)).toEqual({ x: 0, v: 0 })
  })
})

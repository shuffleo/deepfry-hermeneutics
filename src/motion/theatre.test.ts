import state from "./theatre-state.json"
import { loadTheatre, staticRamp, staticTurn, TURN } from "./theatre.ts"

describe("the intro's Theatre sheet", () => {
  it("reads the turn's timing from the committed state without Theatre's core", () => {
    const saved = state.sheetsById.Intro.staticOverrides.byObject.turn
    expect(staticTurn()).toEqual({ ...TURN, ...saved })
  })

  it("agrees with what Theatre's core reads from the same state", async () => {
    const theatre = await loadTheatre()
    expect(theatre.turn()).toEqual(staticTurn())
  })

  it("reads the speed ramp at every round, and between rounds, as Theatre's core reads it", async () => {
    const theatre = await loadTheatre()
    for (let r = 3; r <= 50; r += 0.25) {
      const core = theatre.ramp(r)
      const committed = staticRamp(r)
      for (const k of Object.keys(committed) as (keyof typeof committed)[]) expect(committed[k], `round ${r}, ${k}`).toBeCloseTo(core[k], 3)
    }
  })

  it("keeps the committed ramp's shape: 900 to 500 ms over rounds 3 to 6, near 200 with stutters that only lengthen over 41 to 47, then 300, 700, 1200", () => {
    const at = (r: number) => staticRamp(r).intervalMs
    expect(at(3)).toBe(900)
    expect(at(6)).toBe(500)
    for (let r = 4; r <= 40; r++) expect(at(r), `round ${r}`).toBeLessThanOrEqual(at(r - 1))
    expect(at(40)).toBe(200)
    for (let r = 41; r <= 47; r++) {
      expect(at(r), `round ${r}`).toBeGreaterThanOrEqual(200)
      expect(at(r)).toBeLessThan(400)
    }
    expect([48, 49, 50].map(at)).toEqual([300, 700, 1200])
    for (let r = 3; r <= 50; r++) expect(staticRamp(r).revealMs, `round ${r}`).toBeGreaterThan(0)
    expect(staticRamp(50).holdMs).toBe(600)
  })

  it("keeps every duration and share in range", () => {
    const t = staticTurn()
    expect(t.sendMs).toBeGreaterThan(0)
    expect(t.sendMs).toBeLessThanOrEqual(2000)
    expect(t.bandShare).toBeGreaterThan(0)
    expect(t.bandShare).toBeLessThanOrEqual(0.5)
  })
})

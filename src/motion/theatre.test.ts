import state from "./theatre-state.json"
import { loadTheatre, staticTurn, TURN } from "./theatre.ts"

describe("the intro's Theatre sheet", () => {
  it("reads the turn's timing from the committed state without Theatre's core", () => {
    const saved = state.sheetsById.Intro.staticOverrides.byObject.turn
    expect(staticTurn()).toEqual({ ...TURN, ...saved })
  })

  it("agrees with what Theatre's core reads from the same state", async () => {
    const theatre = await loadTheatre()
    expect(theatre.turn()).toEqual(staticTurn())
  })

  it("keeps every duration and share in range", () => {
    const t = staticTurn()
    expect(t.sendMs).toBeGreaterThan(0)
    expect(t.sendMs).toBeLessThanOrEqual(2000)
    expect(t.bandShare).toBeGreaterThan(0)
    expect(t.bandShare).toBeLessThanOrEqual(0.5)
  })
})

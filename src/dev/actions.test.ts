import { describe, expect, it } from "vitest"
import { ACTIONS, collectActions } from "./actions"

const run = () => {}

describe("collectActions", () => {
  it("takes one action per file and rejects a missing one or an unknown group", () => {
    expect(collectActions({ "./actions/a.ts": { action: { group: "Intro", title: "Replay intro", run } } })).toEqual([
      { group: "Intro", title: "Replay intro", run },
    ])
    expect(() => collectActions({ "./actions/a.ts": {} })).toThrow("./actions/a.ts does not export an action")
    expect(() => collectActions({ "./actions/a.ts": { action: { group: "Intro", title: "Replay intro" } } })).toThrow("does not export an action")
    expect(() => collectActions({ "./actions/a.ts": { action: { group: "Intros", title: "Replay intro", run } } })).toThrow(
      './actions/a.ts puts its action in "Intros", which is not a group',
    )
  })

  it("puts Replay intro in the Intro group of this build", () => {
    expect(ACTIONS.map((a) => `${a.group}: ${a.title}`)).toContain("Intro: Replay intro")
  })
})

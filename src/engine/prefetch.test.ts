import { describe, expect, it } from "vitest"
import { hkManifest } from "@/model/fixtures"
import { round } from "@/model/types"
import { createPrefetchQueue, prefetchPlan, type Need } from "./prefetch"

const rounds = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const describeNeed = (n: Need) => `${n.kind} ${n.round} ${n.url}`

describe("the prefetch queue", () => {
  it("loads every thumb, then the device's stage tier, in play order", () => {
    const plan = prefetchPlan(hkManifest, { tier: "mid" })
    expect(plan.map(describeNeed)).toEqual([
      ...rounds(1, 50).map((r) => `thumb ${r} /media/${hkManifest.frames[r - 1]!.F_Src.thumb}`),
      ...rounds(1, 50).map((r) => `stage ${r} /media/${hkManifest.frames[r - 1]!.F_Src.mid}`),
    ])
  })

  it("never preloads the zoom tier", () => {
    for (const tier of ["mid", "full"] as const) expect(prefetchPlan(hkManifest, { tier }).some((n) => n.url.includes("/zoom/"))).toBe(false)
  })

  it("moves a tapped target to the front: its thumb if still waiting, then its still", () => {
    const queue = createPrefetchQueue(prefetchPlan(hkManifest, { tier: "mid" }))
    for (let i = 0; i < 50; i++) queue.next()
    queue.jump(round(37))
    expect([queue.next(), queue.next()].map((n) => `${n?.kind} ${n?.round}`)).toEqual(["stage 37", "stage 1"])

    const fresh = createPrefetchQueue(prefetchPlan(hkManifest, { tier: "mid" }))
    expect([fresh.next(), fresh.next(), fresh.next()].map((n) => `${n?.kind} ${n?.round}`)).toEqual(["thumb 1", "thumb 2", "thumb 3"])
    fresh.jump(round(37))
    fresh.jump(round(12))
    expect(Array.from({ length: 5 }, () => fresh.next()).map((n) => `${n?.kind} ${n?.round}`)).toEqual([
      "thumb 12",
      "stage 12",
      "thumb 37",
      "stage 37",
      "thumb 4",
    ])
  })

  it("forgets nothing: every need comes out exactly once", () => {
    const plan = prefetchPlan(hkManifest, { tier: "mid" })
    const queue = createPrefetchQueue(plan)
    queue.jump(round(12))
    queue.jump(round(50))
    const out: Need[] = []
    for (let n = queue.next(); n; n = queue.next()) out.push(n)
    expect(out.map(describeNeed).sort()).toEqual(plan.map(describeNeed).sort())
  })
})

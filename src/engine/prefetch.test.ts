import { describe, expect, it } from "vitest"
import { hkManifest } from "@/model/fixtures"
import { round, type Clip, type ViewManifest } from "@/model/types"
import { createPrefetchQueue, prefetchPlan, type Need } from "./prefetch"

const clip = (from: number): Clip => {
  const pair = `${String(from).padStart(2, "0")}-${String(from + 1).padStart(2, "0")}`
  return {
    C_W: 1080,
    C_H: 1446,
    C_Fps: 24,
    C_Frames: 72,
    C_Src: { fwd: `fixture.hk/clips/${pair}.mp4`, rev: `fixture.hk/clips/${pair}.rev.mp4` },
    C_Hash: pair,
  }
}

const videoManifest: ViewManifest = {
  ...hkManifest,
  view: { ...hkManifest.view, V_Mode: "video" },
  transitions: hkManifest.transitions.map((t) => ({ ...t, T_Clip: clip(t.T_From) })),
}

const rounds = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const describeNeed = (n: Need) => `${n.kind} ${n.round} ${n.url}`

describe("the prefetch queue", () => {
  it("loads every thumb, then the device's stage tier, in play order, in image mode", () => {
    const plan = prefetchPlan(hkManifest, { tier: "mid" })
    expect(plan.map(describeNeed)).toEqual([
      ...rounds(1, 50).map((r) => `thumb ${r} /media/${hkManifest.frames[r - 1]!.F_Src.thumb}`),
      ...rounds(1, 50).map((r) => `stage ${r} /media/${hkManifest.frames[r - 1]!.F_Src.mid}`),
    ])
  })

  it("adds the forward clips in play order after the stills in video mode", () => {
    const plan = prefetchPlan(videoManifest, { tier: "full" })
    expect(plan.map((n) => n.kind)).toEqual([...Array(50).fill("thumb"), ...Array(50).fill("stage"), ...Array(49).fill("clip")])
    expect(plan.filter((n) => n.kind === "stage").map((n) => n.url)).toEqual(videoManifest.frames.map((f) => `/media/${f.F_Src.full}`))
    expect(plan.filter((n) => n.kind === "clip").map(describeNeed)).toEqual(
      rounds(1, 49).map((r) => `clip ${r} /media/${videoManifest.transitions[r - 1]!.T_Clip!.C_Src.fwd}`),
    )
  })

  it("never preloads the zoom tier", () => {
    for (const plan of [prefetchPlan(hkManifest, { tier: "full" }), prefetchPlan(videoManifest, { tier: "mid" })]) {
      expect(plan.some((n) => n.url.includes("/zoom/"))).toBe(false)
    }
  })

  it("moves a tapped target to the front: its thumb if still waiting, its still, then the clip that leaves it", () => {
    const queue = createPrefetchQueue(prefetchPlan(videoManifest, { tier: "mid" }))
    for (let i = 0; i < 50; i++) queue.next()

    queue.jump(round(37))
    expect([queue.next(), queue.next(), queue.next()].map((n) => `${n?.kind} ${n?.round}`)).toEqual(["stage 37", "clip 37", "stage 1"])
  })

  it("keeps a jumped clip behind the thumbs still waiting, since every scrub falls back on them", () => {
    const queue = createPrefetchQueue(prefetchPlan(videoManifest, { tier: "mid" }))
    const first = [queue.next(), queue.next(), queue.next()]
    expect(first.map((n) => `${n?.kind} ${n?.round}`)).toEqual(["thumb 1", "thumb 2", "thumb 3"])

    queue.jump(round(37))
    queue.jump(round(12))
    const next = Array.from({ length: 51 }, () => queue.next()).map((n) => `${n?.kind} ${n?.round}`)
    expect(next.slice(0, 4)).toEqual(["thumb 12", "stage 12", "thumb 37", "stage 37"])
    expect(next.slice(4, 49).every((n) => n.startsWith("thumb "))).toBe(true)
    expect(next.slice(49)).toEqual(["clip 12", "clip 37"])
  })

  it("forgets nothing: every need comes out exactly once", () => {
    const plan = prefetchPlan(videoManifest, { tier: "mid" })
    const queue = createPrefetchQueue(plan)
    queue.jump(round(12))
    queue.jump(round(50))
    const out: Need[] = []
    for (let n = queue.next(); n; n = queue.next()) out.push(n)
    expect(out.map(describeNeed).sort()).toEqual(plan.map(describeNeed).sort())
  })
})

// @vitest-environment node
import { describe, expect, it } from "vitest"
import { parseManifest, type ContentView, type ViewContent } from "../../src/model/schema"
import { ms, type Frame } from "../../src/model/types"
import { buildManifest, buildRegistry, type ClipsRecord } from "./manifest"

const view = (over: Partial<ContentView> = {}): ContentView =>
  ({
    V_Key: "fixture.portrait",
    V_Place: "fixture",
    V_Model: "portrait",
    V_Label: "Fixture",
    V_Mode: "image",
    V_Rounds: 4,
    V_AspectW: 56,
    V_AspectH: 75,
    V_TMs: 3000,
    ...over,
  }) as ContentView

const content = (v: ContentView): ViewContent => ({
  view: v,
  frames: Array.from({ length: v.V_Rounds }, (_, i) => ({ F_Round: (i + 1) as never, F_Prompt: `p${i + 1}` })),
  noteKinds: [],
  notes: [],
  statLabels: [],
  stats: [],
  statsFixture: false,
  measures: [],
})

const frames: Frame[] = [1, 2, 3, 4].map((r) => ({
  F_Round: r as never,
  F_Prompt: "",
  F_NatW: 896,
  F_NatH: 1200,
  F_Hash: `h${r}`,
  F_Src: { thumb: `t${r}`, mid: `m${r}`, full: `f${r}`, zoom: `z${r}` },
}))

const clips = (frameCounts: number[]): ClipsRecord => ({
  layout: "clips",
  gop: 12,
  reverse: false,
  clips: frameCounts.map((n, i) => ({
    T_From: i + 1,
    C_W: 1080,
    C_H: 1446,
    C_Fps: 24,
    C_Frames: n,
    C_Hash: `c${i}`,
    C_Src: { fwd: `fixture.portrait/clips/0${i + 1}-0${i + 2}.abcdef12.mp4` },
  })),
})

describe("buildManifest", () => {
  it("times an image view from V_TMs, re-timed per transition by V_TMsAt", () => {
    const m = buildManifest(content(view({ V_TMsAt: { R02: ms(2000) } })), frames, null)
    expect(m.transitions.map((t) => t.T_Ms)).toEqual([3000, 2000, 3000])
    expect(m.transitions.every((t) => !t.T_Clip)).toBe(true)
  })

  it("carries the derived frames, merged with each round's prompt", () => {
    const m = buildManifest(content(view()), frames, null)
    expect(m.frames.map((f) => [f.F_Round, f.F_Prompt, f.F_Src.full])).toEqual([
      [1, "p1", "f1"],
      [2, "p2", "f2"],
      [3, "p3", "f3"],
      [4, "p4", "f4"],
    ])
  })

  it("times a video view from its clips", () => {
    const m = buildManifest(content(view({ V_Mode: "video" })), frames, clips([72, 48, 120]))
    expect(m.transitions.map((t) => t.T_Ms)).toEqual([3000, 2000, 5000])
    expect(m.transitions[2]!.T_Clip).toMatchObject({ C_Frames: 120, C_Src: { fwd: "fixture.portrait/clips/03-04.abcdef12.mp4" } })
  })

  it("writes note and stat anchors as text, the form the app parses", () => {
    const c = {
      ...content(view()),
      noteKinds: [{ K_Id: "obs", K_Label: "Observation", K_Color: "#ffffff" }],
      notes: [{ N_Id: "n1", N_At: { round: 2 as never, pos: 0.5 }, N_Kind: "obs", N_Body: "x" }],
      statLabels: [{ L_Id: "taxi", L_Name: "Taxi", L_Kind: "count" as const, L_Src: "hand" as const, L_Color: "#ff0000" }],
      stats: [{ S_Label: "taxi", S_At: { round: 3 as never, pos: 0 } }],
    }
    const m = buildManifest(c, frames, null)
    expect(m.notes[0]!.N_At).toBe("R02+0.50")
    expect(m.stats[0]!.S_At).toBe("R03")
    expect(parseManifest(JSON.parse(JSON.stringify(m))).notes[0]!.N_At).toEqual({ round: 2, pos: 0.5 })
  })

  it("refuses a video view with no clips or a missing one", () => {
    expect(() => buildManifest(content(view({ V_Mode: "video" })), frames, null)).toThrow(/needs clips/)
    expect(() => buildManifest(content(view({ V_Mode: "video" })), frames, clips([72, 48]))).toThrow(/transitions\.2: video mode needs a clip/)
  })
})

describe("buildRegistry", () => {
  const places = [
    { P_Id: "fixture", P_Label: "Fixture", P_Order: 1 },
    { P_Id: "test", P_Label: "Test", P_Order: 99, P_Test: true },
  ]
  const models = [
    { M_Id: "portrait", M_Label: "Portrait", M_Vendor: "x", M_Order: 1 },
    { M_Id: "synthetic", M_Label: "Synthetic", M_Vendor: "ffmpeg", M_Order: 99, M_Test: true },
  ]
  const views = [
    { V_Key: "test.synthetic", V_Label: "Test", V_Mode: "video", V_Manifest: "test.synthetic/manifest.1.json" },
    { V_Key: "fixture.portrait", V_Label: "Fixture", V_Mode: "image", V_Manifest: "fixture.portrait/manifest.2.json" },
  ] as const

  it("lists production views first, so the default view is never a test view", () => {
    const reg = buildRegistry({ places, models }, [...views], { production: false })
    expect(reg.views.map((v) => v.V_Key)).toEqual(["fixture.portrait", "test.synthetic"])
    expect(reg.places.map((p) => p.P_Id)).toEqual(["fixture", "test"])
  })

  it("leaves test places, models and views out of production builds", () => {
    const reg = buildRegistry({ places, models }, [...views], { production: true })
    expect(reg.views.map((v) => v.V_Key)).toEqual(["fixture.portrait"])
    expect(reg.places.map((p) => p.P_Id)).toEqual(["fixture"])
    expect(reg.models.map((m) => m.M_Id)).toEqual(["portrait"])
  })
})

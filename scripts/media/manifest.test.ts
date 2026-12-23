// @vitest-environment node
import { describe, expect, it } from "vitest"
import { fixtureRun, frameTagsOf } from "../../src/model/fixtures"
import { parseManifest, type ContentView, type ViewContent } from "../../src/model/schema"
import { ms, type Frame } from "../../src/model/types"
import { buildManifest, buildRegistry } from "./manifest"

const view = (over: Partial<ContentView> = {}): ContentView =>
  ({
    V_Key: "fixture.portrait",
    V_Place: "fixture",
    V_Model: "portrait",
    V_Label: "Fixture",
    V_Rounds: 4,
    V_AspectW: 56,
    V_AspectH: 75,
    V_TMs: 3000,
    ...over,
  }) as ContentView

const frames: Frame[] = [1, 2, 3, 4].map((r) => ({
  F_Round: r as never,
  F_Prompt: "",
  F_NatW: 896,
  F_NatH: 1200,
  F_Hash: String(r).repeat(64),
  F_Src: { thumb: `t${r}`, mid: `m${r}`, full: `f${r}`, zoom: `z${r}` },
}))

const content = (v: ContentView): ViewContent => ({
  view: v,
  frames: Array.from({ length: v.V_Rounds }, (_, i) => ({ F_Round: (i + 1) as never, F_Prompt: `p${i + 1}` })),
  noteKinds: [],
  notes: [],
  statLabels: [],
  stats: [],
  measures: [],
  metrics: [],
  frameTags: frameTagsOf(frames),
  run: fixtureRun,
})

describe("buildManifest", () => {
  it("times a view from V_TMs, re-timed per transition by V_TMsAt", () => {
    const m = buildManifest(content(view({ V_TMsAt: { R02: ms(2000) } })), frames)
    expect(m.transitions.map((t) => t.T_Ms)).toEqual([3000, 2000, 3000])
  })

  it("writes no media mode, clip or audio field", () => {
    const m = buildManifest(content(view()), frames)
    expect(m.view).not.toHaveProperty("V_Mode")
    expect(m.transitions.every((t) => Object.keys(t).sort().join() === "T_From,T_Ms")).toBe(true)
    expect(m).not.toHaveProperty("audio")
  })

  it("carries the derived frames, merged with each round's prompt", () => {
    const m = buildManifest(content(view()), frames)
    expect(m.frames.map((f) => [f.F_Round, f.F_Prompt, f.F_Src.full])).toEqual([
      [1, "p1", "f1"],
      [2, "p2", "f2"],
      [3, "p3", "f3"],
      [4, "p4", "f4"],
    ])
  })

  it("writes note and stat anchors as text, the form the app parses", () => {
    const c = {
      ...content(view()),
      noteKinds: [{ K_Id: "obs", K_Label: "Observation", K_Color: "#ffffff" }],
      notes: [{ N_Id: "n1", N_At: { round: 2 as never, pos: 0.5 }, N_Kind: "obs", N_Body: "x" }],
      statLabels: [{ L_Id: "taxi", L_Name: "Taxi", L_Kind: "count" as const, L_Src: "hand" as const, L_Prompt: "taxi", L_Color: "#ff0000" }],
      stats: [{ S_Label: "taxi", S_At: { round: 3 as never, pos: 0 }, S_Conf: 0.5, S_Src: "gdino" as const }],
      run: { ...fixtureRun, D_Prompts: { taxi: "taxi" } },
    }
    const m = buildManifest(c, frames)
    expect(m.notes[0]!.N_At).toBe("R02+0.50")
    expect(m.stats[0]!.S_At).toBe("R03")
    expect(m.frameTags.map((e) => e.E_At)).toEqual(["R01", "R02", "R03", "R04"])
    expect(parseManifest(JSON.parse(JSON.stringify(m))).notes[0]!.N_At).toEqual({ round: 2, pos: 0.5 })
  })

  it("carries Leo's Chinese, RAM++'s Chinese and the phrase the run boxed through to the app, and a label with no boxes", () => {
    const c = {
      ...content(view()),
      statLabels: [
        { L_Id: "porter", L_Name: "Porter", L_NameHant: "擔挑力夫", L_Kind: "count" as const, L_Src: "hand" as const, L_Prompt: "porter carrying a shoulder pole", L_Color: "#ad7f58" },
        { L_Id: "rickshaw", L_Name: "Rickshaw", L_NameHant: "人力車", L_Kind: "count" as const, L_Src: "hand" as const, L_Prompt: "rickshaw", L_Color: "#e54666" },
        { L_Id: "tag:sign", L_Name: "sign", L_NameZh: "标志", L_Kind: "tag" as const, L_Src: "ram" as const, L_Prompt: "sign", L_Color: "#0090ff" },
      ],
      stats: [{ S_Label: "porter", S_At: { round: 2 as never, pos: 0 }, S_Box: { x: 0.1, y: 0.1, w: 0.2, h: 0.4 }, S_Conf: 0.41, S_Src: "gdino" as const }],
      run: { ...fixtureRun, D_Prompts: { porter: "porter carrying a shoulder pole", rickshaw: "rickshaw" } },
    }
    const parsed = parseManifest(JSON.parse(JSON.stringify(buildManifest(c, frames))))
    expect(parsed.statLabels).toEqual(c.statLabels)
    expect(parsed.run!.D_Prompts).toEqual(c.run.D_Prompts)
    expect(parsed.stats.map((s) => s.S_Label)).toEqual(["porter"])
  })

  it("carries the metric specs and the run block", () => {
    const c = {
      ...content(view()),
      measures: [{ G_Id: "drift", G_Method: "m", G_Src: "script" as const, G_Values: [0, 0.2, 0.4, 0.6] }],
      metrics: [
        {
          G_Id: "drift",
          G_Name: "Drift",
          G_Tab: "decay" as const,
          G_Order: 1,
          G_Unit: "" as const,
          G_Digits: 3,
          G_Color: "#ff2d00",
          G_What: "w",
          G_Formula: "f",
          G_High: "h",
          G_Low: "l",
          G_Cite: "c",
        },
      ],
    }
    const m = buildManifest(c, frames)
    expect(m.metrics).toEqual(c.metrics)
    expect(m.run).toEqual(fixtureRun)
  })

  it("fails the build, naming pnpm analysis, when a still changed after the analysis ran", () => {
    const changed = frames.map((f, i) => (i === 1 ? { ...f, F_Hash: "f".repeat(64) } : f))
    expect(() => buildManifest(content(view()), changed)).toThrow("frameTags.1.E_Hash: R02's still is not the one the analysis ran on; run pnpm analysis")
  })
})

describe("buildRegistry", () => {
  const places = [
    { P_Id: "fixture", P_Label: "Fixture", P_Order: 1 },
    { P_Id: "test", P_Label: "Test", P_Order: 99, P_Test: true },
  ]
  const models = [
    { M_Id: "portrait", M_Label: "Portrait", M_Vendor: "x", M_Order: 1 },
    { M_Id: "landscape", M_Label: "Landscape", M_Vendor: "x", M_Order: 99, M_Test: true },
  ]
  const views = [
    { V_Key: "test.landscape", V_Label: "Test", V_Manifest: "test.landscape/manifest.1.json" },
    { V_Key: "fixture.portrait", V_Label: "Fixture", V_Manifest: "fixture.portrait/manifest.2.json" },
  ] as const

  it("lists production views first, so the default view is never a test view", () => {
    const reg = buildRegistry({ places, models }, [...views], { production: false })
    expect(reg.views.map((v) => v.V_Key)).toEqual(["fixture.portrait", "test.landscape"])
    expect(reg.places.map((p) => p.P_Id)).toEqual(["fixture", "test"])
  })

  it("leaves test places, models and views out of production builds", () => {
    const reg = buildRegistry({ places, models }, [...views], { production: true })
    expect(reg.views.map((v) => v.V_Key)).toEqual(["fixture.portrait"])
    expect(reg.places.map((p) => p.P_Id)).toEqual(["fixture"])
    expect(reg.models.map((m) => m.M_Id)).toEqual(["portrait"])
  })
})

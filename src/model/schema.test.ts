import { describe, expect, it } from "vitest"
import registryJson from "../../content/registry.json"
import framesJson from "../../content/hk.nano-banana-pro/frames.json"
import measuresJson from "../../content/hk.nano-banana-pro/measures.json"
import notesJson from "../../content/hk.nano-banana-pro/notes.json"
import statsJson from "../../content/hk.nano-banana-pro/stats.json"
import tagsJson from "../../content/hk.nano-banana-pro/tags.json"
import viewJson from "../../content/hk.nano-banana-pro/view.json"
import { formatAnchor } from "./anchor"
import { ContentError, parseContent, parseContentRegistry, parseManifest, parseRegistry } from "./schema"

const frame = (r: number, w = 1600, h = 900) => ({
  F_Round: r,
  F_Prompt: `prompt ${r}`,
  F_NatW: w,
  F_NatH: h,
  F_Hash: `hash${r}`,
  F_Src: { thumb: `t${r}`, mid: `m${r}`, full: `f${r}`, zoom: `z${r}` },
})
const clip = { C_W: 1280, C_H: 720, C_Fps: 24, C_Frames: 48, C_Src: { av1: "a.mp4" }, C_Hash: "c" }
const cue = { A_Id: "rain", A_Src: "rain.m4a", A_From: "R01", A_Gain: 0.5, A_OnScrub: "mute" }

function manifest() {
  return {
    view: {
      V_Key: "fixture.landscape",
      V_Place: "fixture",
      V_Model: "landscape",
      V_Label: "Fixture · Landscape",
      V_Rounds: 5,
      V_AspectW: 16,
      V_AspectH: 9,
    },
    frames: [frame(1), frame(2), frame(3, 1280, 720), frame(4), frame(5)],
    transitions: [2000, 5000, 1000, 4000].map((T_Ms, i) => ({ T_From: i + 1, T_Ms }) as Record<string, unknown>),
    noteKinds: [{ K_Id: "shown", K_Label: "Shown", K_Color: "#3e63dd" }],
    notes: [
      { N_Id: "n001", N_At: "R02+0.50", N_Kind: "shown", N_Body: "Placeholder", N_Area: { x: 0.5, y: 0.5, r: 0.2, zoom: 2 } },
    ],
    statLabels: [{ L_Id: "neon", L_Name: "Neon", L_Kind: "count", L_Src: "hand", L_Color: "#ff00aa" }],
    stats: [{ S_Label: "neon", S_At: "R03", S_Box: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 } }],
    measures: [{ G_Id: "noise", G_Name: "Noise", G_Method: "m", G_Src: "script", G_Color: "#888888", G_Values: [1, 2, 3, 4, 5] }],
  }
}

function rejects(json: unknown, needle: string) {
  expect(() => parseManifest(json)).toThrow(ContentError)
  expect(() => parseManifest(json)).toThrow(needle)
}

const GONE = "was for video and audio, which the site no longer has"

describe("parseManifest", () => {
  it("accepts a 5-frame landscape view, with no media mode", () => {
    const m = parseManifest(manifest())
    expect(m.notes[0]!.N_At).toEqual({ round: 2, pos: 0.5 })
    expect(m.stats[0]!.S_At).toEqual({ round: 3, pos: 0 })
    expect(Object.keys(m.view).sort()).toEqual(["V_AspectH", "V_AspectW", "V_Key", "V_Label", "V_Model", "V_Place", "V_Rounds"])
  })

  it("rejects a media mode, a clip or an audio cue, naming the field", () => {
    rejects({ ...manifest(), view: { ...manifest().view, V_Mode: "image" } }, `view.V_Mode: V_Mode ${GONE}`)
    const clipped = manifest()
    clipped.transitions[1] = { ...clipped.transitions[1], T_Clip: clip }
    rejects(clipped, `transitions.1.T_Clip: T_Clip ${GONE}`)
    rejects({ ...manifest(), audio: [cue] }, `audio: audio ${GONE}`)
    rejects({ ...manifest(), audio: [] }, `audio: audio ${GONE}`)
  })

  it("rejects a stat anchored between frames", () => {
    const m = manifest()
    m.stats[0]!.S_At = "R03+0.25"
    rejects(m, "stats.0.S_At: R03+0.25 is between frames")
  })

  it("rejects an anchor past the last round", () => {
    const past = manifest()
    past.notes[0]!.N_At = "R06"
    rejects(past, "notes.0.N_At: R06 is past the last round R05")
    const after = manifest()
    after.notes[0]!.N_At = "R05+0.10"
    rejects(after, "notes.0.N_At: R05+0.10 is past the last round R05")
  })

  it("rejects an Area with r = 0", () => {
    const m = manifest()
    m.notes[0]!.N_Area!.r = 0
    rejects(m, "notes.0.N_Area.r")
  })

  it("rejects a measure with the wrong number of values", () => {
    const m = manifest()
    m.measures[0]!.G_Values = [1, 2, 3, 4]
    rejects(m, "measures.0.G_Values: 4 values for 5 rounds")
  })

  it("rejects frames off the view's ratio, out of order or missing", () => {
    const off = manifest()
    off.frames[1] = frame(2, 1600, 1000)
    rejects(off, "frames.1: 1600 × 1000 is off the view's 16:9 ratio")
    const order = manifest()
    order.frames = [frame(1), frame(3), frame(2), frame(4), frame(5)]
    rejects(order, "frames.1.F_Round: expected 2")
    const short = manifest()
    short.transitions.pop()
    rejects(short, "transitions: 3 rows for 5 rounds")
  })

  it("rejects unresolved labels and kinds, boxes outside the frame and confidence above 1", () => {
    const m = manifest()
    m.stats.push({ S_Label: "bus", S_At: "R01" } as never)
    m.notes[0]!.N_Kind = "ghost"
    m.stats[0]!.S_Box = { x: 0.8, y: 0, w: 0.4, h: 0.1 }
    ;(m.stats[0] as Record<string, unknown>).S_Conf = 1.2
    expect(() => parseManifest(m)).toThrow(/stats\.1\.S_Label: "bus"/)
    expect(() => parseManifest(m)).toThrow(/notes\.0\.N_Kind: "ghost"/)
    expect(() => parseManifest(m)).toThrow(/stats\.0\.S_Box/)
    expect(() => parseManifest(m)).toThrow(/stats\.0\.S_Conf/)
  })

  it("caps a note's loupe zoom at loupe.zoomMax", () => {
    const m = manifest()
    m.notes[0]!.N_Area!.zoom = 9
    rejects(m, "notes.0.N_Area.zoom: 9 is above loupe.zoomMax 8")
  })

  it("rejects a view key that does not join its place and model", () => {
    const m = manifest()
    m.view.V_Key = "fixture.portrait"
    rejects(m, 'view.V_Key: "fixture.portrait" should be "fixture.landscape"')
  })
})

describe("parseRegistry", () => {
  it("checks each view key against the places and models", () => {
    const places = [{ P_Id: "hk", P_Label: "Hong Kong", P_Order: 1 }]
    const models = [{ M_Id: "nano-banana-pro", M_Label: "Nano Banana Pro", M_Vendor: "Google", M_Order: 1 }]
    const view = { V_Key: "hk.nano-banana-pro", V_Label: "HK", V_Manifest: "hk.nano-banana-pro/manifest.1.json" }
    expect(parseRegistry({ places, models, views: [view] }).views).toHaveLength(1)
    expect(() => parseRegistry({ places, models, views: [{ ...view, V_Key: "tokyo.nano-banana-pro" }] })).toThrow(
      'views.0.V_Key: place "tokyo" is not in places',
    )
    expect(() => parseRegistry({ places, models, views: [{ ...view, V_Mode: "video" }] })).toThrow(`views.0.V_Mode: V_Mode ${GONE}`)
  })
})

describe("parseContent view.json", () => {
  const files = (view: Record<string, unknown>) => ({
    view: { ...viewJson, ...view },
    frames: framesJson,
    notes: notesJson,
    stats: statsJson,
    tags: tagsJson,
    measures: measuresJson,
  })

  it("re-times single transitions with V_TMsAt, keyed by the frame each one leaves", () => {
    const { view } = parseContent(files({ V_TMsAt: { R10: 2000, R30: 5000 } }))
    expect(view.V_TMsAt).toEqual({ R10: 2000, R30: 5000 })
  })

  it("rejects a V_TMsAt key between frames or with no transition after it", () => {
    expect(() => parseContent(files({ V_TMsAt: { "R10+0.50": 2000 } }))).toThrow("view.json V_TMsAt: R10+0.50 is between frames")
    expect(() => parseContent(files({ V_TMsAt: { R50: 2000 } }))).toThrow("view.json V_TMsAt: no transition leaves R50")
    expect(() => parseContent(files({ V_TMsAt: { R10: 0 } }))).toThrow(ContentError)
  })

  it("names the view it borrows content from with V_From", () => {
    expect(parseContent(files({ V_From: "hk.nano-banana-pro" })).view.V_From).toBe("hk.nano-banana-pro")
    expect(() => parseContent(files({ V_From: "hk" }))).toThrow(ContentError)
  })

  it("rejects a media mode, naming the field", () => {
    expect(() => parseContent(files({ V_Mode: "image" }))).toThrow(`view.json V_Mode: V_Mode ${GONE}`)
  })
})

describe("parseContentRegistry", () => {
  it("keeps the test flags on places and models", () => {
    const reg = parseContentRegistry({
      places: [{ P_Id: "test", P_Label: "Test", P_Order: 99, P_Test: true }],
      models: [{ M_Id: "fixture", M_Label: "Fixture", M_Vendor: "hand", M_Order: 99, M_Test: true }],
    })
    expect(reg.places[0]!.P_Test).toBe(true)
    expect(reg.models[0]!.M_Test).toBe(true)
  })
})

describe("content/hk.nano-banana-pro", () => {
  const content = parseContent({
    view: viewJson,
    frames: framesJson,
    notes: notesJson,
    stats: statsJson,
    tags: tagsJson,
    measures: measuresJson,
  })

  it("lists its place and model in content/registry.json", () => {
    const reg = parseContentRegistry(registryJson)
    expect(reg.places.map((p) => p.P_Id)).toContain(content.view.V_Place)
    expect(reg.models.map((m) => m.M_Id)).toContain(content.view.V_Model)
  })

  it("is a 50-round 56:75 image view on a 3 s default", () => {
    expect(content.view).toMatchObject({ V_Rounds: 50, V_AspectW: 56, V_AspectH: 75, V_TMs: 3000 })
  })

  it("types the seed prompt in round 1 and the follow-up in every later round", () => {
    expect(content.frames).toHaveLength(50)
    expect(content.frames[0]!.F_Prompt).toBe("A maximalist kitsch of Hong Kong aesthetics and symbolism. 極致港風. HK-maxxing.")
    for (const f of content.frames.slice(1)) {
      expect(f.F_Prompt).toBe("Try harder. Add more Hong Kong-ness to the mix. Make the image super Hong Kong")
    }
  })

  it("holds 10 placeholder notes at R01, R06 … R46, with areas on R11 and R36", () => {
    expect(content.notes.map((n) => formatAnchor(n.N_At))).toEqual(
      Array.from({ length: 10 }, (_, i) => formatAnchor({ round: (1 + 5 * i) as never, pos: 0 })),
    )
    expect(content.noteKinds.map((k) => k.K_Id)).toEqual(["shown", "absent"])
    for (const n of content.notes) expect(n.N_Body.startsWith("Placeholder")).toBe(true)
    expect(content.notes.filter((n) => n.N_Area).map((n) => n.N_At.round)).toEqual([11, 36])
  })

  it("seeds Leo's four labels with fixture events", () => {
    expect(content.statLabels.map((l) => [l.L_Id, l.L_Name])).toEqual([
      ["neon-sign", "Neon 招牌"],
      ["chinese-chars", "Chinese characters"],
      ["delivery-worker", "Food delivery worker"],
      ["lion-dance", "舞獅 Lion dance"],
    ])
    expect(content.statsFixture).toBe(true)
    expect(content.stats.length).toBeGreaterThan(0)
  })
})

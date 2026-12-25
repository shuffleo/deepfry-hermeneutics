import { describe, expect, it } from "vitest"
import lockJson from "../../analysis/ground/models.lock.json"
import metricsJson from "../../content/metrics.json"
import registryJson from "../../content/registry.json"
import framesJson from "../../analysis/baselines/nano-banana-50/frames.json"
import measuresJson from "../../analysis/baselines/nano-banana-50/measures.json"
import fullFramesJson from "../../content/hk.nano-banana-pro/frames.json"
import fullMeasuresJson from "../../content/hk.nano-banana-pro/measures.json"
import fullViewJson from "../../content/hk.nano-banana-pro/view.json"
import notesJson from "../../content/hk.nano-banana-pro/notes.json"
import statsJson from "../../content/hk.nano-banana-pro/stats.json"
import tagsJson from "../../content/hk.nano-banana-pro/tags.json"
import viewJson from "../../analysis/baselines/nano-banana-50/view.json"
import { formatAnchor } from "./anchor"
import { fixtureRun } from "./fixtures"
import { metricsOn } from "./metrics"
import { ContentError, parseContent, parseContentRegistry, parseManifest, parseRegistry } from "./schema"

// Leo's 23 labels in his order, his Chinese as he wrote it, after the four from before; 外賣員 is delivery-worker.
// Hello Kitty keeps its own name, with no Chinese.
const LEO_LABELS = [
  ["minibus", "小巴", "Minibus", "minibus"],
  ["taxi", "的士", "Taxi", "taxi"],
  ["tram", "電車", "Tram", "double-decker tram"],
  ["hawker-stall", "小販攤檔", "Stall", "hawker stall"],
  ["air-conditioner", "冷氣機", "Air con", "air conditioner"],
  ["old-building", "舊樓", "Old building", "old tenement building"],
  ["bruce-lee", "李小龍", "Bruce Lee", "bruce lee"],
  ["hello-kitty", undefined, "Hello Kitty", "hello kitty"],
  ["laundry", "晾衣服", "Laundry", "clothes hanging to dry"],
  ["qipao", "旗袍", "Qipao", "qipao dress"],
  ["plastic-toys", "塑膠玩具", "Plastic toys", "plastic toys"],
  ["lantern", "燈籠", "Lantern", "lantern"],
  ["joss-paper", "冥紙", "Joss paper", "joss paper"],
  ["fish-tank", "魚缸", "Fish tank", "fish tank"],
  ["porter", "擔挑力夫", "Porter", "porter carrying a shoulder pole"],
  ["rickshaw", "人力車", "Rickshaw", "rickshaw"],
  ["siu-mei", "燒味", "Siu mei", "roast meat"],
  ["bamboo-scaffolding", "竹棚", "Scaffolding", "bamboo scaffolding"],
  ["calendar", "日曆", "Calendar", "calendar"],
  ["altar", "祭壇", "Altar", "altar"],
  ["vintage-poster", "舊海報", "Old poster", "vintage poster"],
  ["older-person", "老人家", "Older person", "elderly person"],
]

const hashOf = (r: number) => String(r % 10).repeat(64)
const frame = (r: number, w = 1600, h = 900) => ({
  F_Round: r,
  F_Prompt: `prompt ${r}`,
  F_NatW: w,
  F_NatH: h,
  F_Hash: hashOf(r),
  F_Src: { thumb: `t${r}`, mid: `m${r}`, full: `f${r}`, zoom: `z${r}` },
})
const spec = (G_Id: string, G_Tab: string, G_Order: number) => ({
  G_Id,
  G_Name: G_Id,
  G_Tab,
  G_Order,
  G_Unit: "",
  G_Digits: 2,
  G_Color: "#f2f2ee",
  G_What: "what",
  G_Formula: "formula",
  G_High: "high",
  G_Low: "low",
  G_Cite: "cite",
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
    statLabels: [
      { L_Id: "neon", L_Name: "Neon", L_Kind: "count", L_Src: "hand", L_Prompt: "neon sign", L_Color: "#ff00aa" } as Record<string, unknown>,
      { L_Id: "tag:sign", L_Name: "sign", L_NameZh: "标志", L_Kind: "tag", L_Src: "ram", L_Prompt: "sign", L_Color: "#3e63dd" },
    ],
    stats: [{ S_Label: "neon", S_At: "R03", S_Box: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, S_Conf: 0.4, S_Src: "gdino" } as Record<string, unknown>],
    measures: [
      { G_Id: "noise", G_Method: "m", G_Src: "script", G_Values: [1, 2, 3, 4, 5] } as Record<string, unknown>,
      { G_Id: "harmony", G_Method: "m", G_Src: "script", G_Values: [1, 1, 1, 1, 1], G_Fit: ["X", "X", "T", "X", "X"] },
    ],
    metrics: [spec("harmony", "color", 1), spec("noise", "hidden", 1)],
    frameTags: [1, 2, 3, 4, 5].map((r) => ({ E_At: `R0${r}`, E_Hash: hashOf(r), E_Tags: [{ id: "tag:sign", score: 0.9 }] })),
    run: { ...fixtureRun, D_Distract: { neon: ["person"] }, D_Prompts: { neon: "neon sign" } } as Record<string, unknown>,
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

  it("rejects harmony's fits with the wrong length or a template Matsuda has no name for", () => {
    const short = manifest()
    short.measures[1]!.G_Fit = ["X", "X"]
    rejects(short, "measures.1.G_Fit: 2 templates for 5 rounds")
    const odd = manifest()
    odd.measures[1]!.G_Fit = ["X", "X", "Z", "X", "X"]
    rejects(odd, "measures.1.G_Fit.2")
  })

  it("rejects a metric spec with no measure, a measure with no spec and two metrics in one place on a tab", () => {
    const ghost = manifest()
    ghost.metrics.push(spec("ghost", "decay", 1))
    rejects(ghost, 'metrics.2.G_Id: "ghost" is not a measure; run pnpm analysis:measure')
    const unnamed = manifest()
    unnamed.metrics.pop()
    rejects(unnamed, 'metrics: measure "noise" has no spec in content/metrics.json')
    const clash = manifest()
    clash.metrics[1] = spec("noise", "color", 1)
    rejects(clash, "metrics.1.G_Order: 1 is taken on the color tab")
  })

  it("rejects a frame tag scored above 1, naming no tag label, or missing a frame", () => {
    const high = manifest()
    high.frameTags[1]!.E_Tags[0]!.score = 1.2
    rejects(high, "frameTags.1.E_Tags.0.score: 1.2 is outside 0..1")
    const ghost = manifest()
    ghost.frameTags[0]!.E_Tags.push({ id: "tag:ghost", score: 0.7 })
    rejects(ghost, 'frameTags.0.E_Tags.1.id: "tag:ghost" is not a tag label')
    const short = manifest()
    short.frameTags.pop()
    rejects(short, "frameTags: 4 rows for 5 rounds")
  })

  it("fails, naming pnpm analysis, when a still is not the one the analysis ran on", () => {
    const m = manifest()
    m.frames[2] = { ...frame(3, 1280, 720), F_Hash: hashOf(9) }
    rejects(m, "frameTags.2.E_Hash: R03's still is not the one the analysis ran on; run pnpm analysis")
  })

  it("rejects a run that pins a model by branch, and a distractor on a label that is not a count", () => {
    const branch = manifest()
    branch.run.D_Detector = "IDEA-Research/grounding-dino-base@main:model.safetensors"
    rejects(branch, 'run.D_Detector: "IDEA-Research/grounding-dino-base@main:model.safetensors" does not pin a 40-character commit hash')
    const tag = manifest()
    tag.run.D_Distract = { "tag:sign": ["person"] }
    rejects(tag, 'run.D_Distract: "tag:sign" is not a count label')
  })

  it("rejects a count label with no Grounding DINO phrase", () => {
    const m = manifest()
    delete m.statLabels[0]!.L_Prompt
    rejects(m, 'statLabels.0.L_Prompt: count label "neon" needs a Grounding DINO phrase')
  })

  it("keeps a curated L_NameHant beside L_Name and RAM++'s L_NameZh, and refuses it on a RAM++ tag", () => {
    const m = manifest()
    m.statLabels[0] = { ...m.statLabels[0], L_NameHant: "霓虹招牌" }
    const parsed = parseManifest(JSON.parse(JSON.stringify(m)))
    expect(parsed.statLabels.map((l) => [l.L_Id, l.L_Name, l.L_NameHant, l.L_NameZh])).toEqual([
      ["neon", "Neon", "霓虹招牌", undefined],
      ["tag:sign", "sign", undefined, "标志"],
    ])
    const tag = manifest()
    tag.statLabels[1] = { ...tag.statLabels[1]!, L_NameHant: "標誌" }
    rejects(tag, `statLabels.1.L_NameHant: "tag:sign" is a RAM++ tag; its Chinese stays RAM++'s own in L_NameZh`)
  })

  it("rejects a count label the run did not box, or boxed with another phrase, so a label with no boxes is known to have run", () => {
    const missing = manifest()
    missing.run.D_Prompts = {}
    rejects(missing, 'run.D_Prompts: count label "neon" was not in the run; run pnpm analysis:ground')
    const changed = manifest()
    changed.statLabels[0]!.L_Prompt = "neon light sign"
    rejects(changed, 'run.D_Prompts.neon: the run boxed "neon sign", the label\'s L_Prompt is "neon light sign"; run pnpm analysis:ground')
    const extra = manifest()
    extra.run.D_Prompts = { neon: "neon sign", "tag:sign": "sign" }
    rejects(extra, 'run.D_Prompts: "tag:sign" is not a count label')
    const quiet = manifest()
    quiet.stats = []
    expect(parseManifest(quiet).stats).toEqual([])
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
    m.stats.push({ S_Label: "bus", S_At: "R01", S_Src: "hand" } as never)
    m.notes[0]!.N_Kind = "ghost"
    m.stats[0]!.S_Box = { x: 0.8, y: 0, w: 0.4, h: 0.1 }
    ;(m.stats[0] as Record<string, unknown>).S_Conf = 1.2
    expect(() => parseManifest(m)).toThrow(/stats\.1\.S_Label: "bus"/)
    expect(() => parseManifest(m)).toThrow(/notes\.0\.N_Kind: "ghost"/)
    expect(() => parseManifest(m)).toThrow(/stats\.0\.S_Box/)
    expect(() => parseManifest(m)).toThrow(/stats\.0\.S_Conf/)
  })

  it("keeps a reviewed relabel's proposal label and score apart from its own label", () => {
    const withStat = (s: Record<string, unknown>) => {
      const m = manifest()
      m.statLabels.push({ L_Id: "tram", L_Name: "Tram", L_Kind: "count", L_Src: "hand", L_Prompt: "tram", L_Color: "#00aa88" })
      m.run.D_Prompts = { neon: "neon sign", tram: "tram" }
      m.stats.push({ S_Label: "neon", S_At: "R02", S_Box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, ...s })
      return m
    }
    const review = { S_Src: "review", S_From: "tram", S_FromConf: 0.6 }
    expect(parseManifest(withStat(review)).stats[1]).toMatchObject({ S_Src: "review", S_From: "tram", S_FromConf: 0.6 })
    expect(parseManifest(withStat({ ...review, S_From: "tag:sign" })).stats[1]!.S_From).toBe("tag:sign")
    rejects(withStat({ ...review, S_Conf: 0.6 }), "stats.1.S_Conf: a review box has no score for its own label")
    rejects(withStat({ S_Src: "review", S_From: "tram" }), "stats.1: a review box needs S_From and S_FromConf")
    rejects(withStat({ ...review, S_From: "neon" }), 'stats.1.S_From: a review box was relabelled from another label, not "neon"')
    rejects(withStat({ ...review, S_From: "bus" }), 'stats.1.S_From: "bus" is not a stat label')
    rejects(withStat({ ...review, S_FromConf: 1.4 }), "stats.1.S_FromConf: 1.4 is outside 0..1")
    rejects(withStat({ ...review, S_Label: "tag:sign", S_From: "neon" }), 'stats.1.S_Label: a review box names a count label, not "tag:sign"')
    rejects(withStat({ S_Src: "gdino" }), "stats.1.S_Conf: a gdino box needs its score")
    rejects(withStat({ S_Src: "gdino", S_Conf: 0.4, S_From: "tram", S_FromConf: 0.6 }), "stats.1: only a review box has S_From and S_FromConf")
    rejects(withStat({ S_Src: "hand", S_Conf: 0.4 }), "stats.1.S_Conf: a hand box has no score")
    rejects(withStat({ S_Src: "hand", S_From: "tram" }), "stats.1: only a review box has S_From and S_FromConf")
  })

  it("holds every detector score to the run's D_BoxThr, so the boxes and the run that floors them agree", () => {
    const m = manifest()
    m.stats.push(
      { S_Label: "neon", S_At: "R02", S_Conf: 0.2, S_Src: "gdino" },
      { S_Label: "neon", S_At: "R02", S_Src: "review", S_From: "tag:sign", S_FromConf: 0.2 },
    )
    rejects(m, "stats.1.S_Conf: 0.2 is under the run's D_BoxThr 0.25")
    rejects(m, "stats.2.S_FromConf: 0.2 is under the run's D_BoxThr 0.25")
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

  it("accepts optional legacy M_Tag metadata for old registries", () => {
    const places = [{ P_Id: "hk", P_Label: "Hong Kong", P_Order: 1 }]
    const model = { M_Id: "nano-banana-pro", M_Label: "Nano Banana Pro", M_Vendor: "Google", M_Order: 1 }
    const views = [{ V_Key: "hk.nano-banana-pro", V_Label: "HK", V_Manifest: "hk.nano-banana-pro/manifest.1.json" }]
    expect(parseRegistry({ places, models: [{ ...model, M_Tag: "NANO-BANANA" }], views }).models[0]!.M_Tag).toBe("NANO-BANANA")
    expect(parseRegistry({ places, models: [model], views }).models[0]!.M_Tag).toBeUndefined()
    expect(() => parseRegistry({ places, models: [{ ...model, M_Tag: 7 }], views })).toThrow(/models\.0\.M_Tag/)
  })
})

const committed = {
  view: viewJson,
  frames: framesJson,
  notes: { noteKinds: notesJson.noteKinds, notes: [] },
  stats: statsJson,
  tags: tagsJson,
  measures: measuresJson,
  metrics: metricsJson,
}

describe("parseContent view.json", () => {
  const files = (view: Record<string, unknown>) => ({ ...committed, view: { ...viewJson, ...view } })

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
  const content = parseContent(committed, { lock: lockJson })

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

  it("loads the authored notes across the expanded view, including the final round", () => {
    const full = parseContent({ ...committed, view: fullViewJson, frames: fullFramesJson, measures: fullMeasuresJson, notes: notesJson }, { lock: lockJson })
    expect(full.notes).toHaveLength(50)
    expect(full.noteKinds.map((k) => k.K_Id)).toEqual(["shown", "absent"])
    expect(formatAnchor(full.notes[0]!.N_At)).toBe("R01")
    expect(formatAnchor(full.notes.at(-1)!.N_At)).toBe("R365")
    expect(full.notes.find((n) => n.N_Id === "n012")?.N_Area).toBeDefined()
  })

  it("holds Leo's labels in his Chinese and short English, each boxed by Grounding DINO on its own phrase", () => {
    const counts = content.statLabels.filter((l) => l.L_Kind === "count")
    expect(counts.map((l) => [l.L_Id, l.L_NameHant, l.L_Name, l.L_Prompt])).toEqual([
      ["neon-sign", undefined, "Neon 招牌", "neon sign"],
      ["chinese-chars", undefined, "Chinese characters", "chinese characters"],
      ["delivery-worker", "外賣員", "Delivery rider", "delivery rider with delivery box"],
      ["lion-dance", undefined, "舞獅 Lion dance", "lion dance"],
      ...LEO_LABELS,
    ])
    expect(counts.every((l) => l.L_Src === "hand")).toBe(true)
    expect(new Set(counts.map((l) => l.L_Color)).size).toBe(counts.length)
    expect(content.run!.D_Prompts).toEqual(Object.fromEntries(counts.map((l) => [l.L_Id, l.L_Prompt])))
    for (const s of content.stats) {
      expect(["gdino", "review"]).toContain(s.S_Src)
      expect(s.S_Conf ?? s.S_FromConf).toBeGreaterThanOrEqual(content.run!.D_BoxThr)
      expect(s.S_Box!.w * s.S_Box!.h).toBeLessThanOrEqual(content.run!.D_MaxArea)
    }
  })

  it("names every other label after a RAM++ tag, with its Chinese name, and tags every frame", () => {
    const tags = content.statLabels.filter((l) => l.L_Kind === "tag")
    expect(tags.length).toBeGreaterThan(0)
    for (const l of tags) {
      expect(l).toMatchObject({ L_Src: "ram", L_Id: `tag:${l.L_Name.replaceAll(" ", "-")}` })
      expect(l.L_NameZh, l.L_Id).toBeTruthy()
    }
    expect(content.frameTags.map((e) => e.E_At.round)).toEqual(content.frames.map((f) => f.F_Round))
  })

  it("rejects a run whose model revisions differ from analysis/ground/models.lock.json", () => {
    const D_Detector = tagsJson.run.D_Detector.replace(/@[0-9a-f]{40}/, `@${"0".repeat(40)}`)
    const files = { ...committed, tags: { ...tagsJson, run: { ...tagsJson.run, D_Detector } } }
    expect(() => parseContent(files, { lock: lockJson })).toThrow(
      `tags.json run.D_Detector: "${D_Detector}" is not analysis/ground/models.lock.json's "${tagsJson.run.D_Detector}"; run pnpm analysis:ground`,
    )
  })

  it("rejects a measure series of the wrong length and a box outside the frame", () => {
    const measures = { measures: measuresJson.measures.map((g, i) => (i ? g : { ...g, G_Values: g.G_Values.slice(1) })) }
    expect(() => parseContent({ ...committed, measures })).toThrow("measures.json measures.0.G_Values: 49 values for 50 rounds")
    const stats = { ...statsJson, stats: statsJson.stats.map((s, i) => (i ? s : { ...s, S_Box: { ...s.S_Box, x: 0.9, w: 0.2 } })) }
    expect(() => parseContent({ ...committed, stats })).toThrow("stats.json stats.0.S_Box")
  })

  it("puts Figma's six metrics on COLOR and DECAY in Figma's order, and the narrative's six on no tab", () => {
    const ids = (tab: "color" | "decay" | "hidden") => metricsOn(content.metrics, tab).map((s) => s.G_Id)
    expect(ids("color")).toEqual(["colorfulness", "harmony", "colorEntropy"])
    expect(ids("decay")).toEqual(["drift", "similarity", "quality"])
    expect(ids("hidden").sort()).toEqual(["chroma", "nearBlack", "noise", "redCast", "rmsContrast", "stepSsim"])
  })
})

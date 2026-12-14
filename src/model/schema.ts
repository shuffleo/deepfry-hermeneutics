import * as v from "valibot"
import { formatAnchor, isAnchorText, parseAnchor } from "./anchor.ts"
import type {
  Anchor,
  Area,
  AudioCue,
  Box,
  Measure,
  ModelId,
  Ms,
  Note,
  NoteKind,
  PlaceId,
  Registry,
  Round,
  StatEvent,
  StatLabel,
  View,
  ViewKey,
  ViewManifest,
} from "./types.ts"

export class ContentError extends Error {
  readonly issues: string[]
  constructor(issues: string[]) {
    super(issues.join("\n"))
    this.name = "ContentError"
    this.issues = issues
  }
}

// loupe.zoomMax's default; a note's loupe never zooms further than the user's can.
export const ZOOM_MAX = 8

const Id = v.pipe(v.string(), v.regex(/^[a-z0-9][a-z0-9-]*$/, "a lowercase id"))
const Text = v.pipe(v.string(), v.minLength(1, "empty"))
const Num = v.pipe(v.number(), v.finite())
const Count = v.pipe(v.number(), v.integer(), v.minValue(1))
const Color = v.pipe(v.string(), v.regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/, "a #rrggbb color"))
const AnchorText = v.pipe(
  v.string(),
  v.check(isAnchorText, (i) => `${JSON.stringify(i.input)} is not an anchor like R07 or R07+0.50`),
  v.transform((s): Anchor => parseAnchor(s)),
)
const RoundNum = v.pipe(Count, v.transform((n) => n as Round))
const MsNum = v.pipe(Num, v.transform((n) => n as Ms))
const PlaceIdS = v.pipe(Id, v.transform((s) => s as PlaceId))
const ModelIdS = v.pipe(Id, v.transform((s) => s as ModelId))
const ViewKeyS = v.pipe(
  v.string(),
  v.regex(/^[a-z0-9][a-z0-9-]*\.[a-z0-9][a-z0-9-]*$/, "a view key like hk.nano-banana-pro"),
  v.transform((s) => s as ViewKey),
)
const Mode = v.picklist(["image", "video"])

const BoxS = v.object({ x: Num, y: Num, w: Num, h: Num })
const AreaS = v.object({ x: Num, y: Num, r: Num, zoom: Num })

const PlaceS = v.object({ P_Id: PlaceIdS, P_Label: Text, P_Order: Num })
const ModelS = v.object({ M_Id: ModelIdS, M_Label: Text, M_Vendor: Text, M_Order: Num })
const RegistryViewS = v.object({ V_Key: ViewKeyS, V_Label: Text, V_Mode: Mode, V_Manifest: Text })

const ViewS = v.object({
  V_Key: ViewKeyS,
  V_Place: PlaceIdS,
  V_Model: ModelIdS,
  V_Label: Text,
  V_Mode: Mode,
  V_Rounds: v.pipe(Count, v.minValue(2)),
  V_AspectW: v.pipe(Num, v.gtValue(0)),
  V_AspectH: v.pipe(Num, v.gtValue(0)),
})

export const ClipS = v.object({
  C_W: Count,
  C_H: Count,
  C_Fps: v.pipe(Num, v.gtValue(0)),
  C_Frames: Count,
  C_Src: v.record(v.string(), Text),
  C_Hash: Text,
  C_Prompt: v.optional(v.string()),
})

const FrameS = v.object({
  F_Round: RoundNum,
  F_Prompt: Text,
  F_Alt: v.optional(Text),
  F_NatW: Count,
  F_NatH: Count,
  F_Hash: Text,
  F_Src: v.object({ thumb: Text, mid: Text, full: Text, zoom: Text }),
})

const TransitionS = v.object({ T_From: RoundNum, T_Ms: MsNum, T_Clip: v.optional(ClipS) })
const NoteKindS = v.object({ K_Id: Id, K_Label: Text, K_Color: Color })
const NoteS = v.object({ N_Id: Text, N_At: AnchorText, N_Kind: Text, N_Body: Text, N_Area: v.optional(AreaS) })
const StatLabelS = v.object({
  L_Id: Id,
  L_Name: Text,
  L_Kind: v.picklist(["count", "tag"]),
  L_Src: v.picklist(["hand", "yolo26"]),
  L_Color: Color,
})
const StatEventS = v.object({ S_Label: Text, S_At: AnchorText, S_Box: v.optional(BoxS), S_Conf: v.optional(Num) })
const MeasureS = v.object({
  G_Id: Id,
  G_Name: Text,
  G_Method: Text,
  G_Src: v.picklist(["script", "hand"]),
  G_Color: Color,
  G_Values: v.array(v.number()),
})
const AudioCueS = v.object({
  A_Id: Text,
  A_Src: Text,
  A_From: AnchorText,
  A_To: v.optional(AnchorText),
  A_Gain: Num,
  A_Loop: v.optional(v.object({ start: Num, end: Num })),
  A_OnScrub: v.picklist(["mute", "follow", "duck"]),
})

const RegistryS = v.object({ places: v.array(PlaceS), models: v.array(ModelS), views: v.array(RegistryViewS) })
// Test places and models, and the views on them, go into the registry only on dev, CI and preview builds.
const ContentRegistryS = v.object({
  places: v.array(v.object({ ...PlaceS.entries, P_Test: v.optional(v.boolean()) })),
  models: v.array(v.object({ ...ModelS.entries, M_Test: v.optional(v.boolean()) })),
})

const ManifestS = v.object({
  view: ViewS,
  frames: v.array(FrameS),
  transitions: v.array(TransitionS),
  noteKinds: v.array(NoteKindS),
  notes: v.array(NoteS),
  statLabels: v.array(StatLabelS),
  stats: v.array(StatEventS),
  measures: v.array(MeasureS),
  audio: v.array(AudioCueS),
})

const PositiveMs = v.pipe(MsNum, v.gtValue(0 as Ms))
export const ContentViewS = v.object({
  ...ViewS.entries,
  V_TMs: PositiveMs,
  // Transition lengths other than V_TMs, keyed by the frame the transition leaves: { "R10": 2000 }.
  V_TMsAt: v.optional(v.record(v.string(), PositiveMs)),
  // A view that borrows another view's stills, prompts, notes, stats and measures, as test views do.
  V_From: v.optional(ViewKeyS),
})
export const ContentFramesS = v.object({
  frames: v.array(v.object({ F_Round: RoundNum, F_Prompt: Text, F_Alt: v.optional(Text) })),
})
export const ContentNotesS = v.object({ noteKinds: v.array(NoteKindS), notes: v.array(NoteS) })
export const ContentStatsS = v.object({
  fixture: v.optional(v.boolean()),
  statLabels: v.array(StatLabelS),
  stats: v.array(StatEventS),
})
export const ContentMeasuresS = v.object({ measures: v.array(MeasureS) })

export type ContentView = v.InferOutput<typeof ContentViewS>
export type ContentRegistry = v.InferOutput<typeof ContentRegistryS>
export type ContentFrame = v.InferOutput<typeof ContentFramesS>["frames"][number]

export type ViewContent = {
  view: ContentView
  frames: ContentFrame[]
  noteKinds: NoteKind[]
  notes: Note[]
  statLabels: StatLabel[]
  stats: StatEvent[]
  statsFixture: boolean
  measures: Measure[]
}

type Options = { zoomMax?: number }

export function parseRegistry(json: unknown): Registry {
  const reg = run(RegistryS, json, "")
  const issues: string[] = []
  checkUnique(issues, "places", reg.places, (p) => p.P_Id)
  checkUnique(issues, "models", reg.models, (m) => m.M_Id)
  checkUnique(issues, "views", reg.views, (x) => x.V_Key)
  const places = new Set<string>(reg.places.map((p) => p.P_Id))
  const models = new Set<string>(reg.models.map((m) => m.M_Id))
  reg.views.forEach((view, i) => {
    const [place, model] = view.V_Key.split(".") as [string, string]
    if (!places.has(place)) issues.push(`views.${i}.V_Key: place "${place}" is not in places`)
    if (!models.has(model)) issues.push(`views.${i}.V_Key: model "${model}" is not in models`)
  })
  return done(issues, reg)
}

export function parseContentRegistry(json: unknown): ContentRegistry {
  const reg = run(ContentRegistryS, json, "registry.json ")
  const issues: string[] = []
  checkUnique(issues, "registry.json places", reg.places, (p) => p.P_Id)
  checkUnique(issues, "registry.json models", reg.models, (m) => m.M_Id)
  return done(issues, reg)
}

export function parseManifest(json: unknown, opts: Options = {}): ViewManifest {
  const m = run(ManifestS, json, "")
  const issues: string[] = []
  const rounds = m.view.V_Rounds
  checkView(issues, "view", m.view)

  if (m.frames.length !== rounds) issues.push(`frames: ${m.frames.length} rows for ${rounds} rounds`)
  m.frames.forEach((f, i) => {
    if (f.F_Round !== i + 1) issues.push(`frames.${i}.F_Round: expected ${i + 1}, found ${f.F_Round}`)
    const want = m.view.V_AspectW / m.view.V_AspectH
    if (Math.abs(f.F_NatW / f.F_NatH / want - 1) > 0.005) {
      issues.push(`frames.${i}: ${f.F_NatW} × ${f.F_NatH} is off the view's ${m.view.V_AspectW}:${m.view.V_AspectH} ratio`)
    }
  })

  if (m.transitions.length !== rounds - 1) issues.push(`transitions: ${m.transitions.length} rows for ${rounds} rounds`)
  m.transitions.forEach((t, i) => {
    const path = `transitions.${i}`
    if (t.T_From !== i + 1) issues.push(`${path}.T_From: expected ${i + 1}, found ${t.T_From}`)
    if (!(t.T_Ms > 0)) issues.push(`${path}.T_Ms: ${t.T_Ms} is not a positive length`)
    if (m.view.V_Mode === "video" && !t.T_Clip) issues.push(`${path}: video mode needs a clip`)
    if (t.T_Clip) {
      const clipMs = (t.T_Clip.C_Frames / t.T_Clip.C_Fps) * 1000
      if (Math.abs(t.T_Ms - clipMs) > 1000 / t.T_Clip.C_Fps) {
        issues.push(`${path}.T_Ms: ${t.T_Ms} ms disagrees with its clip's ${round2(clipMs)} ms`)
      }
    }
  })

  checkNotes(issues, "", rounds, m.noteKinds, m.notes, opts)
  checkStats(issues, "", rounds, m.statLabels, m.stats)
  checkMeasures(issues, "", rounds, m.measures)
  checkAudio(issues, rounds, m.audio)
  return done(issues, m)
}

export type ContentFiles = {
  view: unknown
  frames: unknown
  notes: unknown
  stats: unknown
  tags: unknown
  measures: unknown
}

export function parseContent(files: ContentFiles, opts: Options = {}): ViewContent {
  const view = run(ContentViewS, files.view, "view.json ")
  const { frames } = run(ContentFramesS, files.frames, "frames.json ")
  const notes = run(ContentNotesS, files.notes, "notes.json ")
  const stats = run(ContentStatsS, files.stats, "stats.json ")
  const tags = run(ContentStatsS, files.tags, "tags.json ")
  const { measures } = run(ContentMeasuresS, files.measures, "measures.json ")
  const issues: string[] = []
  const rounds = view.V_Rounds
  checkView(issues, "view.json", view)
  checkTMsAt(issues, view)
  if (frames.length !== rounds) issues.push(`frames.json frames: ${frames.length} rows for ${rounds} rounds`)
  frames.forEach((f, i) => {
    if (f.F_Round !== i + 1) issues.push(`frames.json frames.${i}.F_Round: expected ${i + 1}, found ${f.F_Round}`)
  })
  checkNotes(issues, "notes.json ", rounds, notes.noteKinds, notes.notes, opts)
  const statLabels = [...stats.statLabels, ...tags.statLabels]
  checkUnique(issues, "stats.json and tags.json statLabels", statLabels, (l) => l.L_Id)
  checkStats(issues, "stats.json ", rounds, statLabels, stats.stats)
  checkStats(issues, "tags.json ", rounds, statLabels, tags.stats)
  checkMeasures(issues, "measures.json ", rounds, measures)
  return done(issues, {
    view,
    frames,
    noteKinds: notes.noteKinds,
    notes: notes.notes,
    statLabels,
    stats: [...stats.stats, ...tags.stats],
    statsFixture: stats.fixture ?? false,
    measures,
  })
}

function run<S extends v.GenericSchema>(schema: S, json: unknown, prefix: string): v.InferOutput<S> {
  const result = v.safeParse(schema, json)
  if (result.success) return result.output
  throw new ContentError(
    result.issues.map((issue) => {
      const path = v.getDotPath(issue)
      return `${prefix}${path ?? "(root)"}: ${issue.message}`
    }),
  )
}

function done<T>(issues: string[], value: T): T {
  if (issues.length) throw new ContentError(issues)
  return value
}

function checkView(issues: string[], path: string, view: View) {
  const want = `${view.V_Place}.${view.V_Model}`
  if (view.V_Key !== want) issues.push(`${path}.V_Key: "${view.V_Key}" should be "${want}"`)
}

function checkTMsAt(issues: string[], view: ContentView) {
  for (const key of Object.keys(view.V_TMsAt ?? {})) {
    if (!isAnchorText(key)) issues.push(`view.json V_TMsAt: ${JSON.stringify(key)} is not a frame like R10`)
    else if (parseAnchor(key).pos !== 0) issues.push(`view.json V_TMsAt: ${key} is between frames`)
    else if (parseAnchor(key).round >= view.V_Rounds) issues.push(`view.json V_TMsAt: no transition leaves ${key}`)
  }
}

function checkUnique<T>(issues: string[], path: string, rows: readonly T[], key: (row: T) => string) {
  const seen = new Set<string>()
  for (const row of rows) {
    const k = key(row)
    if (seen.has(k)) issues.push(`${path}: "${k}" appears twice`)
    seen.add(k)
  }
}

function checkAnchor(issues: string[], path: string, a: Anchor, rounds: number, onFrame = false) {
  if (a.round > rounds || (a.round === rounds && a.pos > 0)) {
    issues.push(`${path}: ${formatAnchor(a)} is past the last round ${formatAnchor({ round: rounds as Round, pos: 0 })}`)
  } else if (onFrame && a.pos !== 0) {
    issues.push(`${path}: ${formatAnchor(a)} is between frames; a stat sits on a frame`)
  }
}

function checkBox(issues: string[], path: string, b: Box) {
  const inside = b.x >= 0 && b.y >= 0 && b.w > 0 && b.h > 0 && b.x + b.w <= 1 + 1e-9 && b.y + b.h <= 1 + 1e-9
  if (!inside) issues.push(`${path}: ${JSON.stringify(b)} lies outside the frame`)
}

function checkArea(issues: string[], path: string, a: Area, zoomMax: number) {
  if (a.x < 0 || a.x > 1 || a.y < 0 || a.y > 1) issues.push(`${path}: centre ${a.x}, ${a.y} lies outside the frame`)
  if (!(a.r > 0 && a.r <= 0.5)) issues.push(`${path}.r: ${a.r} is outside 0 < r <= 0.5`)
  if (a.zoom < 1) issues.push(`${path}.zoom: ${a.zoom} is below 1`)
  if (a.zoom > zoomMax) issues.push(`${path}.zoom: ${a.zoom} is above loupe.zoomMax ${zoomMax}`)
}

function checkNotes(issues: string[], prefix: string, rounds: number, kinds: NoteKind[], notes: Note[], opts: Options) {
  checkUnique(issues, `${prefix}noteKinds`, kinds, (k) => k.K_Id)
  checkUnique(issues, `${prefix}notes`, notes, (n) => n.N_Id)
  const known = new Set(kinds.map((k) => k.K_Id))
  notes.forEach((n, i) => {
    const path = `${prefix}notes.${i}`
    checkAnchor(issues, `${path}.N_At`, n.N_At, rounds)
    if (!known.has(n.N_Kind)) issues.push(`${path}.N_Kind: "${n.N_Kind}" is not a note kind`)
    if (n.N_Area) checkArea(issues, `${path}.N_Area`, n.N_Area, opts.zoomMax ?? ZOOM_MAX)
  })
}

function checkStats(issues: string[], prefix: string, rounds: number, labels: StatLabel[], stats: StatEvent[]) {
  if (prefix === "") checkUnique(issues, "statLabels", labels, (l) => l.L_Id)
  const known = new Set(labels.map((l) => l.L_Id))
  stats.forEach((s, i) => {
    const path = `${prefix}stats.${i}`
    if (!known.has(s.S_Label)) issues.push(`${path}.S_Label: "${s.S_Label}" is not a stat label`)
    checkAnchor(issues, `${path}.S_At`, s.S_At, rounds, true)
    if (s.S_Box) checkBox(issues, `${path}.S_Box`, s.S_Box)
    if (s.S_Conf !== undefined && !(s.S_Conf >= 0 && s.S_Conf <= 1)) issues.push(`${path}.S_Conf: ${s.S_Conf} is outside 0..1`)
  })
}

function checkMeasures(issues: string[], prefix: string, rounds: number, measures: Measure[]) {
  checkUnique(issues, `${prefix}measures`, measures, (g) => g.G_Id)
  measures.forEach((g, i) => {
    const path = `${prefix}measures.${i}.G_Values`
    if (g.G_Values.length !== rounds) issues.push(`${path}: ${g.G_Values.length} values for ${rounds} rounds`)
    if (!g.G_Values.every(Number.isFinite)) issues.push(`${path}: every value must be a finite number`)
  })
}

function checkAudio(issues: string[], rounds: number, cues: AudioCue[]) {
  checkUnique(issues, "audio", cues, (a) => a.A_Id)
  cues.forEach((a, i) => {
    checkAnchor(issues, `audio.${i}.A_From`, a.A_From, rounds)
    if (a.A_To) checkAnchor(issues, `audio.${i}.A_To`, a.A_To, rounds)
    if (!(a.A_Gain >= 0 && a.A_Gain <= 1)) issues.push(`audio.${i}.A_Gain: ${a.A_Gain} is outside 0..1`)
  })
}

function round2(n: number) {
  return Math.round(n * 100) / 100
}

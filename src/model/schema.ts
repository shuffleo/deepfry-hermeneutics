import * as v from "valibot"
import { formatAnchor, isAnchorText, parseAnchor } from "./anchor.ts"
import { checkMeasures, TEMPLATES } from "./measures.ts"
import { checkMetrics } from "./metrics.ts"
import { checkFrameTags, checkHashes, checkRun, type ModelsLock } from "./tags.ts"
import { unreachable } from "./unreachable.ts"
import type {
  Anchor,
  Area,
  Box,
  DetectRun,
  FrameTags,
  Measure,
  MetricSpec,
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
const MetricId = v.pipe(v.string(), v.regex(/^[a-z][a-zA-Z0-9]*$/, "a camelCase id like colorEntropy"))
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
// A field of the video and audio media the site no longer has. A file that still carries one fails, naming it.
const Removed = (field: string) => v.optional(v.never(`${field} was for video and audio, which the site no longer has`))

const BoxS = v.object({ x: Num, y: Num, w: Num, h: Num })
const AreaS = v.object({ x: Num, y: Num, r: Num, zoom: Num })

const PlaceS = v.object({ P_Id: PlaceIdS, P_Label: Text, P_Order: Num })
const ModelS = v.object({ M_Id: ModelIdS, M_Label: Text, M_Vendor: Text, M_Order: Num, M_Tag: v.optional(Text) })
const RegistryViewS = v.object({ V_Key: ViewKeyS, V_Label: Text, V_Mode: Removed("V_Mode"), V_Manifest: Text })

const ViewS = v.object({
  V_Key: ViewKeyS,
  V_Place: PlaceIdS,
  V_Model: ModelIdS,
  V_Label: Text,
  V_Mode: Removed("V_Mode"),
  V_Rounds: v.pipe(Count, v.minValue(2)),
  V_AspectW: v.pipe(Num, v.gtValue(0)),
  V_AspectH: v.pipe(Num, v.gtValue(0)),
  V_AnalysisPending: v.optional(v.boolean()),
  V_ReviewedRounds: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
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

const TransitionS = v.object({ T_From: RoundNum, T_Ms: MsNum, T_Clip: Removed("T_Clip") })
const NoteKindS = v.object({ K_Id: Id, K_Label: Text, K_Color: Color })
const NoteS = v.object({ N_Id: Text, N_At: AnchorText, N_Kind: Text, N_Body: Text, N_Area: v.optional(AreaS) })
const StatLabelS = v.object({
  L_Id: v.pipe(v.string(), v.regex(/^(tag:)?[a-z0-9][a-z0-9-]*$/, "a lowercase id, with tag: before a RAM++ tag's")),
  L_Name: Text,
  L_NameZh: v.optional(Text),
  L_NameHant: v.optional(Text),
  L_Category: v.optional(Id),
  L_Kind: v.picklist(["count", "tag"]),
  L_Src: v.picklist(["hand", "ram"]),
  L_Prompt: v.optional(Text),
  L_Color: Color,
})
const StatEventS = v.object({
  S_Label: Text,
  S_At: AnchorText,
  S_Box: v.optional(BoxS),
  S_Conf: v.optional(Num),
  S_Src: v.picklist(["gdino", "review", "hand"]),
  S_From: v.optional(Text),
  S_FromConf: v.optional(Num),
})
const MeasureS = v.object({
  G_Id: MetricId,
  G_Method: Text,
  G_Src: v.picklist(["script", "hand"]),
  G_Values: v.array(v.number()),
  G_Through: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
  G_Fit: v.optional(v.array(v.picklist(TEMPLATES))),
})
const MetricSpecS = v.object({
  G_Id: MetricId,
  G_Name: Text,
  G_Tab: v.picklist(["color", "decay", "contrast", "hidden"]),
  G_Order: Count,
  G_Unit: v.picklist(["", "%", "bits"]),
  G_Digits: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(6)),
  G_Color: Color,
  G_What: Text,
  G_Formula: Text,
  G_High: Text,
  G_Low: Text,
  G_Cite: Text,
  G_Alias: v.optional(Text),
})
const DetectRunS = v.object({
  D_Tagger: Text,
  D_TagCode: Text,
  D_TagSize: Count,
  D_TagTok: Text,
  D_Detector: Text,
  D_BoxThr: v.pipe(Num, v.minValue(0), v.maxValue(1)),
  D_TextThr: v.pipe(Num, v.minValue(0), v.maxValue(1)),
  D_NmsIou: v.pipe(Num, v.minValue(0), v.maxValue(1)),
  D_MaxArea: v.pipe(Num, v.gtValue(0), v.maxValue(1)),
  D_Distract: v.record(v.string(), v.array(Text)),
  D_Prompts: v.record(v.string(), Text),
  D_TileTags: v.optional(v.array(Text)),
  D_Taxonomy: v.optional(v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/, "a sha256 in hex"))),
  D_Libs: v.record(v.string(), Text),
  D_Device: v.picklist(["cpu", "cuda", "mps"]),
  D_At: v.pipe(v.string(), v.isoTimestamp("an ISO 8601 time with its offset")),
})
const FrameTagsS = v.object({
  E_At: AnchorText,
  E_Hash: v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/, "a sha256 in hex")),
  E_Tags: v.array(v.object({ id: Text, score: Num })),
})
const LockedModelS = v.object({ repo: Text, revision: Text, weights: v.optional(Text) })
const ModelsLockS = v.object({ tagger: LockedModelS, tagCode: LockedModelS, tagTokenizer: LockedModelS, detector: LockedModelS })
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
  metrics: v.array(MetricSpecS),
  frameTags: v.array(FrameTagsS),
  run: v.nullable(DetectRunS),
  audio: Removed("audio"),
})

const PositiveMs = v.pipe(MsNum, v.gtValue(0 as Ms))
export const ContentViewS = v.object({
  ...ViewS.entries,
  V_TMs: PositiveMs,
  V_MasterExt: v.optional(v.picklist(["jpeg", "png"])),
  // Transition lengths other than V_TMs, keyed by the frame the transition leaves: { "R10": 2000 }.
  V_TMsAt: v.optional(v.record(v.string(), PositiveMs)),
  // A view that borrows another view's stills, prompts, notes, stats and measures, as test views do.
  V_From: v.optional(ViewKeyS),
})
export const ContentFramesS = v.object({
  frames: v.array(v.object({ F_Round: RoundNum, F_Prompt: Text, F_Alt: v.optional(Text) })),
})
export const ContentNotesS = v.object({ noteKinds: v.array(NoteKindS), notes: v.array(NoteS) })
export const ContentStatsS = v.object({ statLabels: v.array(StatLabelS), stats: v.array(StatEventS) })
export const ContentTagsS = v.object({ ...ContentStatsS.entries, run: v.nullable(DetectRunS), frameTags: v.array(FrameTagsS) })
export const ContentMeasuresS = v.object({ measures: v.array(MeasureS) })
export const ContentMetricsS = v.object({ metrics: v.array(MetricSpecS) })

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
  measures: Measure[]
  metrics: MetricSpec[]
  frameTags: FrameTags[]
  run: DetectRun | null
}

// lock is analysis/ground/models.lock.json, which only the build reads.
type Options = { zoomMax?: number; lock?: unknown }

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
  })

  checkNotes(issues, "", rounds, m.noteKinds, m.notes, opts)
  checkLabels(issues, "", m.statLabels)
  checkStats(issues, "", rounds, m.statLabels, m.stats)
  checkMeasures(issues, "", rounds, m.measures, m.view.V_AnalysisPending)
  checkMetrics(issues, "", m.metrics, m.measures, m.view.V_AnalysisPending)
  checkAnalysis(issues, "", m.view, m.statLabels, m.stats, m.frameTags, m.run)
  if (m.run) checkFloor(issues, "", m.stats, m.run)
  checkHashes(issues, m.frames, m.frameTags)
  return done(issues, m)
}

export type ContentFiles = {
  view: unknown
  frames: unknown
  notes: unknown
  stats: unknown
  tags: unknown
  measures: unknown
  metrics: unknown
}

export function parseContent(files: ContentFiles, opts: Options = {}): ViewContent {
  const view = run(ContentViewS, files.view, "view.json ")
  const { frames } = run(ContentFramesS, files.frames, "frames.json ")
  const notes = run(ContentNotesS, files.notes, "notes.json ")
  const stats = run(ContentStatsS, files.stats, "stats.json ")
  const tags = run(ContentTagsS, files.tags, "tags.json ")
  const { measures } = run(ContentMeasuresS, files.measures, "measures.json ")
  const { metrics } = run(ContentMetricsS, files.metrics, "metrics.json ")
  const lock = opts.lock === undefined ? undefined : (run(ModelsLockS, opts.lock, "models.lock.json ") satisfies ModelsLock)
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
  checkLabels(issues, "stats.json ", stats.statLabels)
  checkLabels(issues, "tags.json ", tags.statLabels)
  checkStats(issues, "stats.json ", rounds, statLabels, stats.stats)
  checkStats(issues, "tags.json ", rounds, statLabels, tags.stats)
  checkAnalysis(issues, "tags.json ", view, statLabels, [...stats.stats, ...tags.stats], tags.frameTags, tags.run, lock)
  if (tags.run) { checkFloor(issues, "stats.json ", stats.stats, tags.run); checkFloor(issues, "tags.json ", tags.stats, tags.run) }
  checkMeasures(issues, "measures.json ", rounds, measures, view.V_AnalysisPending)
  checkMetrics(issues, "metrics.json ", metrics, measures, view.V_AnalysisPending)
  return done(issues, {
    view,
    frames,
    noteKinds: notes.noteKinds,
    notes: notes.notes,
    statLabels,
    stats: [...stats.stats, ...tags.stats],
    measures,
    metrics,
    frameTags: tags.frameTags,
    run: tags.run,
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

// Missing analysis is not equivalent to observations of zero. Legacy reviewed
// frames may be retained as a contiguous prefix, never as full-model aggregates.
function checkAnalysis(issues: string[], prefix: string, view: View, labels: StatLabel[], stats: StatEvent[], frames: FrameTags[], run: DetectRun | null, lock?: ModelsLock) {
  const covered = view.V_ReviewedRounds ?? view.V_Rounds
  if (covered > view.V_Rounds || (!view.V_AnalysisPending && covered !== view.V_Rounds))
    issues.push(prefix + "reviewed frames must match the view unless explicitly pending")
  checkFrameTags(issues, prefix, covered, labels, frames)
  if (covered === 0) {
    if (run || labels.length || stats.length) issues.push(prefix + "an unreviewed view must not claim detections or a completed run")
    return
  }
  if (!run) { issues.push(prefix + "a reviewed view needs a detection run"); return }
  if (stats.some(s => s.S_At.round > covered)) issues.push(prefix + "detections exceed the reviewed frame range")
  checkRun(issues, prefix, run, labels, lock)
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

function checkLabels(issues: string[], prefix: string, labels: StatLabel[]) {
  labels.forEach((l, i) => {
    if (l.L_Kind === "count" && !l.L_Prompt) issues.push(`${prefix}statLabels.${i}.L_Prompt: count label "${l.L_Id}" needs a Grounding DINO phrase`)
    if (l.L_Src === "ram" && l.L_NameHant !== undefined) {
      issues.push(`${prefix}statLabels.${i}.L_NameHant: "${l.L_Id}" is a RAM++ tag; its Chinese stays RAM++'s own in L_NameZh`)
    }
  })
}

function checkStats(issues: string[], prefix: string, rounds: number, labels: StatLabel[], stats: StatEvent[]) {
  if (prefix === "") checkUnique(issues, "statLabels", labels, (l) => l.L_Id)
  const kinds = new Map(labels.map((l) => [l.L_Id, l.L_Kind]))
  stats.forEach((s, i) => {
    const path = `${prefix}stats.${i}`
    if (!kinds.has(s.S_Label)) issues.push(`${path}.S_Label: "${s.S_Label}" is not a stat label`)
    checkAnchor(issues, `${path}.S_At`, s.S_At, rounds, true)
    if (s.S_Box) checkBox(issues, `${path}.S_Box`, s.S_Box)
    if (s.S_Conf !== undefined && !(s.S_Conf >= 0 && s.S_Conf <= 1)) issues.push(`${path}.S_Conf: ${s.S_Conf} is outside 0..1`)
    checkSource(issues, path, s, kinds)
  })
}

// The run keeps no box under D_BoxThr, so a lower score came from another run than the one whose threshold floors it.
function checkFloor(issues: string[], prefix: string, stats: StatEvent[], run: DetectRun) {
  stats.forEach((s, i) => {
    const path = `${prefix}stats.${i}`
    if (s.S_Conf !== undefined && s.S_Conf < run.D_BoxThr) issues.push(`${path}.S_Conf: ${s.S_Conf} is under the run's D_BoxThr ${run.D_BoxThr}`)
    if (s.S_FromConf !== undefined && s.S_FromConf < run.D_BoxThr) {
      issues.push(`${path}.S_FromConf: ${s.S_FromConf} is under the run's D_BoxThr ${run.D_BoxThr}`)
    }
  })
}

// S_Conf is only ever the detector's score for S_Label's own prompt; a reviewed relabel carries its proposal's apart.
function checkSource(issues: string[], path: string, s: StatEvent, kinds: Map<string, StatLabel["L_Kind"]>) {
  const from = s.S_From !== undefined || s.S_FromConf !== undefined
  switch (s.S_Src) {
    case "gdino":
      if (s.S_Conf === undefined) issues.push(`${path}.S_Conf: a gdino box needs its score`)
      if (from) issues.push(`${path}: only a review box has S_From and S_FromConf`)
      return
    case "review":
      if (s.S_Conf !== undefined) issues.push(`${path}.S_Conf: a review box has no score for its own label; its proposal's is S_FromConf`)
      if (kinds.has(s.S_Label) && kinds.get(s.S_Label) !== "count") {
        issues.push(`${path}.S_Label: a review box names a count label, not "${s.S_Label}"`)
      }
      if (s.S_From === undefined || s.S_FromConf === undefined) {
        issues.push(`${path}: a review box needs S_From and S_FromConf`)
        return
      }
      if (s.S_From === s.S_Label) issues.push(`${path}.S_From: a review box was relabelled from another label, not "${s.S_From}"`)
      else if (!kinds.has(s.S_From)) issues.push(`${path}.S_From: "${s.S_From}" is not a stat label`)
      if (!(s.S_FromConf >= 0 && s.S_FromConf <= 1)) issues.push(`${path}.S_FromConf: ${s.S_FromConf} is outside 0..1`)
      return
    case "hand":
      if (s.S_Conf !== undefined) issues.push(`${path}.S_Conf: a hand box has no score`)
      if (from) issues.push(`${path}: only a review box has S_From and S_FromConf`)
      return
    default:
      unreachable(s.S_Src)
  }
}

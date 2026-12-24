export type Brand<T, B> = T & { readonly __brand: B }
export type PlaceId = Brand<string, "PlaceId">
export type ModelId = Brand<string, "ModelId">
export type ViewKey = Brand<string, "ViewKey">
export type Round = Brand<number, "Round">
export type Ms = Brand<number, "Ms">

export const ms = (n: number) => n as Ms
export const round = (n: number) => n as Round

// x, y, w, h are shares of the frame, from its top left corner.
export type Box = { x: number; y: number; w: number; h: number }
// A loupe on a frame: centre x, y as shares of the frame, radius r as a share of the frame width, zoom as a multiple.
export type Area = { x: number; y: number; r: number; zoom: number }

export interface Place {
  P_Id: PlaceId
  P_Label: string
  P_Order: number
}

export interface Model {
  M_Id: ModelId
  M_Label: string
  M_Vendor: string
  M_Order: number
  // Legacy registry metadata, accepted for older datasets but never rendered.
  M_Tag?: string
}

export interface RegistryView {
  V_Key: ViewKey
  V_Label: string
  V_Manifest: string
}

export interface Registry {
  places: Place[]
  models: Model[]
  views: RegistryView[]
}

export interface View {
  V_Key: ViewKey
  V_Place: PlaceId
  V_Model: ModelId
  V_Label: string
  V_Rounds: number
  V_AspectW: number
  V_AspectH: number
  // Explicit incomplete analysis state; undefined denotes a fully analyzed view.
  V_AnalysisPending?: boolean
  V_ReviewedRounds?: number
}

export interface FrameSrc {
  thumb: string
  mid: string
  full: string
  zoom: string
}

export interface Frame {
  F_Round: Round
  F_Prompt: string
  F_Alt?: string
  F_NatW: number
  F_NatH: number
  F_Hash: string
  F_Src: FrameSrc
}

// T_To is T_From + 1, derived, never stored.
export interface Transition {
  T_From: Round
  T_Ms: Ms
}

// pos runs 0 <= pos < 1 through the transition that leaves `round`; 0 is on the frame.
export type Anchor = { round: Round; pos: number }

export interface NoteKind {
  K_Id: string
  K_Label: string
  K_Color: string
}

export interface Note {
  N_Id: string
  N_At: Anchor
  N_Kind: string
  N_Body: string
  N_Area?: Area
}

// A count is one of Leo's labels, named by hand; a tag is a RAM++ tag, with an id like "tag:neon-light".
export interface StatLabel {
  L_Id: string
  // Short English, for chips and rows.
  L_Name: string
  // RAM++'s own Chinese name, machine output, on tags only.
  L_NameZh?: string
  // Hong Kong Traditional Chinese as Leo wrote it, on his labels only; never converted from L_NameZh.
  L_NameHant?: string
  L_Category?: string
  L_Kind: "count" | "tag"
  L_Src: "hand" | "ram"
  // Grounding DINO's phrase, English and lowercase. Every count has one.
  L_Prompt?: string
  L_Color: string
}

// One box on a frame. S_Conf is the detector's score for S_Label's own prompt and nothing else, so a "review" box,
// placed by the detector and named by the reviewer, has none: S_From and S_FromConf are the label and score it was
// proposed with. analysis/ground/review.py writes the "gdino" and "review" events and keeps the "hand" ones.
export interface StatEvent {
  S_Label: string
  S_At: Anchor
  S_Box?: Box
  S_Conf?: number
  S_Src: "gdino" | "review" | "hand"
  S_From?: string
  S_FromConf?: number
}

export type Template = "i" | "V" | "L" | "I" | "T" | "Y" | "X"

// One metric's value on every frame, index round - 1. Its label, tab and hover-card text are its MetricSpec.
export interface Measure {
  G_Id: string
  G_Method: string
  G_Src: "script" | "hand"
  G_Values: number[]
  // Explicitly validated prefix of a pending analysis; never extrapolate.
  G_Through?: number
  // Harmony's winning Matsuda template on each frame.
  G_Fit?: Template[]
}

export type MetricTab = "color" | "decay" | "contrast" | "hidden"

// content/metrics.json: how the panel shows a measure, the same for every view.
export interface MetricSpec {
  G_Id: string
  G_Name: string
  G_Tab: MetricTab
  G_Order: number
  G_Unit: "" | "%" | "bits"
  G_Digits: number
  G_Color: string
  G_What: string
  G_Formula: string
  G_High: string
  G_Low: string
  G_Cite: string
  // The artistic narrative's name for it, for panel.names.
  G_Alias?: string
}

// Who tagged and boxed the frames: each model as "repo@revision", the weights file after a colon.
export interface DetectRun {
  D_Tagger: string
  D_TagCode: string
  D_TagSize: number
  D_TagTok: string
  D_Detector: string
  D_BoxThr: number
  D_TextThr: number
  D_NmsIou: number
  // Boxes over this share of the frame are dropped.
  D_MaxArea: number
  // Phrases grounded beside a count label's own, whose boxes are dropped: { "delivery-worker": ["person"] }.
  D_Distract: Record<string, string[]>
  // The phrase the run boxed for each count label, so a label with no boxes is known to have run.
  D_Prompts: Record<string, string>
  // Targets additionally grounded on overlapping native-image tiles.
  D_TileTags?: string[]
  // SHA-256 of content/keyword-taxonomy.json, present on taxonomy-based runs.
  D_Taxonomy?: string
  D_Libs: Record<string, string>
  D_Device: "cpu" | "cuda" | "mps"
  D_At: string
}

// Every RAM++ tag above its threshold on one frame, and the master it ran on.
export interface FrameTags {
  E_At: Anchor
  E_Hash: string
  E_Tags: { id: string; score: number }[]
}

export interface ViewManifest {
  view: View
  frames: Frame[]
  transitions: Transition[]
  noteKinds: NoteKind[]
  notes: Note[]
  statLabels: StatLabel[]
  stats: StatEvent[]
  measures: Measure[]
  metrics: MetricSpec[]
  frameTags: FrameTags[]
  run: DetectRun | null
}

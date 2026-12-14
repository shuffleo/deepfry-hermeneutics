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
}

export type MediaMode = "image" | "video"

export interface RegistryView {
  V_Key: ViewKey
  V_Label: string
  V_Mode: MediaMode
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
  V_Mode: MediaMode
  V_Rounds: number
  V_AspectW: number
  V_AspectH: number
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

export interface Clip {
  C_W: number
  C_H: number
  C_Fps: number
  C_Frames: number
  C_Src: Record<string, string>
  C_Hash: string
  C_Prompt?: string
}

// T_To is T_From + 1, derived, never stored.
export interface Transition {
  T_From: Round
  T_Ms: Ms
  T_Clip?: Clip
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

export interface StatLabel {
  L_Id: string
  L_Name: string
  L_Kind: "count" | "tag"
  L_Src: "hand" | "yolo26"
  L_Color: string
}

export interface StatEvent {
  S_Label: string
  S_At: Anchor
  S_Box?: Box
  S_Conf?: number
}

export interface Measure {
  G_Id: string
  G_Name: string
  G_Method: string
  G_Src: "script" | "hand"
  G_Color: string
  G_Values: number[]
}

export interface AudioCue {
  A_Id: string
  A_Src: string
  A_From: Anchor
  A_To?: Anchor
  A_Gain: number
  A_Loop?: { start: number; end: number }
  A_OnScrub: "mute" | "follow" | "duck"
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
  audio: AudioCue[]
}

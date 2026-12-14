import { DEFAULTS } from "../settings/file.ts"
import { buildTimeline, type Timeline } from "./timeline.ts"
import { ms, round, type Frame, type Transition, type View, type ViewManifest } from "./types.ts"

export function evenTransitions(rounds: number, each: number): Transition[] {
  return Array.from({ length: rounds - 1 }, (_, i) => ({ T_From: round(i + 1), T_Ms: ms(each) }))
}

export const hkTransitions = evenTransitions(50, 3000)

// A 5-frame landscape view with mixed durations, so nothing assumes 50 frames, 3 s or portrait.
export const landscapeView = {
  V_Key: "fixture.landscape",
  V_Place: "fixture",
  V_Model: "landscape",
  V_Label: "Fixture · Landscape",
  V_Rounds: 5,
  V_AspectW: 16,
  V_AspectH: 9,
} as const

export function framesOf(view: { V_Key: string; V_Rounds: number; V_AspectW: number; V_AspectH: number }): Frame[] {
  return Array.from({ length: view.V_Rounds }, (_, i) => {
    const r = String(i + 1).padStart(2, "0")
    return {
      F_Round: round(i + 1),
      F_Prompt: `Round ${r}`,
      F_NatW: view.V_AspectW * 16,
      F_NatH: view.V_AspectH * 16,
      F_Hash: `hash${r}`,
      F_Src: { thumb: `${view.V_Key}/thumb/${r}.webp`, mid: `${view.V_Key}/mid/${r}.webp`, full: `${view.V_Key}/full/${r}.webp`, zoom: `${view.V_Key}/zoom/${r}.webp` },
    }
  })
}

// The HK view's shape: 50 portrait frames at 56:75, 3 s apart, with nothing else in the manifest.
export const hkManifest: ViewManifest = {
  view: {
    V_Key: "fixture.hk",
    V_Place: "fixture",
    V_Model: "hk",
    V_Label: "Fixture · HK",
    V_Rounds: 50,
    V_AspectW: 56,
    V_AspectH: 75,
  } as View,
  frames: framesOf({ V_Key: "fixture.hk", V_Rounds: 50, V_AspectW: 56, V_AspectH: 75 }),
  transitions: hkTransitions,
  noteKinds: [],
  notes: [],
  statLabels: [],
  stats: [],
  measures: [],
}

export const landscapeTransitions: Transition[] = [
  { T_From: round(1), T_Ms: ms(2000) },
  { T_From: round(2), T_Ms: ms(5000) },
  { T_From: round(3), T_Ms: ms(1000) },
  { T_From: round(4), T_Ms: ms(4000) },
]

// The timeline the player builds for hkManifest with the committed play.frameMs.
export const hkTimeline: Timeline = buildTimeline(hkManifest.view.V_Rounds, DEFAULTS["play.frameMs"])

import { ms, round, type Transition } from "./types.ts"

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
  V_Mode: "image",
  V_Rounds: 5,
  V_AspectW: 16,
  V_AspectH: 9,
} as const

export const landscapeTransitions: Transition[] = [
  { T_From: round(1), T_Ms: ms(2000) },
  { T_From: round(2), T_Ms: ms(5000) },
  { T_From: round(3), T_Ms: ms(1000) },
  { T_From: round(4), T_Ms: ms(4000) },
]

import type { Ease } from "../model/ease.ts"

export type { Ease }

export type Unit = "ms" | "px" | "%" | "vw" | "x" | "fps" | "°"

// Each kind carries its row's default, which defaults.json overrides with the values Leo saved.
export type Spec =
  | { kind: "number"; min: number; max: number; step: number; unit?: Unit; default: number }
  | { kind: "boolean"; default: boolean }
  | { kind: "option"; options: readonly string[]; default: string }
  | { kind: "color"; default: string }
  | { kind: "ease"; default: Ease }
  // Shown, not edited, for values another tool owns.
  | { kind: "readonly"; default: string }

// Pane folders in the decision register's order. Each decision id starts with its group's id.
export const GROUPS = [
  { id: "L", title: "Layout" },
  { id: "LK", title: "Look" },
  { id: "TL", title: "Timeline and scrub" },
  { id: "TR", title: "Transport" },
  { id: "MD", title: "Media" },
  { id: "LP", title: "Loupe, desktop" },
  { id: "ZM", title: "Zoom on phones and tablets" },
  { id: "HV", title: "Hover cue" },
  { id: "VC", title: "VCR display" },
  { id: "IN", title: "Intro" },
  { id: "OT", title: "Outro" },
  { id: "PN", title: "Panel" },
  { id: "ST", title: "Boxes" },
  { id: "DV", title: "Developer mode" },
  { id: "AB", title: "About" },
  { id: "DL", title: "Delight" },
  { id: "AX", title: "Accessibility" },
] as const

export type GroupId = (typeof GROUPS)[number]["id"]
export type Group = (typeof GROUPS)[number]["title"]

export type Entry = Spec & { group: Group; decision: string; label: string; sub?: string }

export type ValueOf<E> = E extends { kind: "number" }
  ? number
  : E extends { kind: "boolean" }
    ? boolean
    : E extends { kind: "option"; options: readonly (infer O)[] }
      ? O
      : E extends { kind: "color" }
        ? string
        : E extends { kind: "ease" }
          ? Ease
          : E extends { kind: "readonly" }
            ? string
            : never

export function groupOf(decision: string): Group {
  const id = /^[A-Z]+/.exec(decision)?.[0]
  const group = GROUPS.find((g) => g.id === id)
  if (!group) throw new Error(`decision ${decision} has no group`)
  return group.title
}

type Meta = { sub?: string }
type Range = { min: number; max: number; step: number; unit?: Unit } & Meta

export const ms = (max: number, step = 10, min = 0) => ({ min, max, step, unit: "ms" as const })
export const px = (min: number, max: number, step = 1) => ({ min, max, step, unit: "px" as const })
export const pct = (min: number, max: number, step = 1) => ({ min, max, step, unit: "%" as const })
export const times = (min: number, max: number, step: number) => ({ min, max, step, unit: "x" as const })
export const share = (step = 0.01, min = 0, max = 1) => ({ min, max, step })

export function num(decision: string, label: string, range: Range, value: number) {
  const { sub, ...rest } = range
  return { group: groupOf(decision), decision, label, kind: "number" as const, ...rest, default: value, ...(sub ? { sub } : {}) }
}

export function bool(decision: string, label: string, value: boolean) {
  return { group: groupOf(decision), decision, label, kind: "boolean" as const, default: value }
}

export function opt<const O extends readonly string[]>(decision: string, label: string, options: O, value: O[number], meta: Meta = {}) {
  return { group: groupOf(decision), decision, label, kind: "option" as const, options, default: value, ...meta }
}

export function color(decision: string, label: string, value: string) {
  return { group: groupOf(decision), decision, label, kind: "color" as const, default: value }
}

export function ease(decision: string, label: string, value: Ease) {
  return { group: groupOf(decision), decision, label, kind: "ease" as const, default: value }
}

export function readonly(decision: string, label: string, value: string) {
  return { group: groupOf(decision), decision, label, kind: "readonly" as const, default: value }
}

// One area file's rows, in the decision register's order.
export function defineRows<const R extends Record<string, Entry>>(r: R): R {
  return r
}

type Merged<U> = (U extends unknown ? (u: U) => void : never) extends (all: infer I) => void ? I : never

// The registry from the area files, in the order given. A key in two files is an error naming both.
export function collectRows<const A extends Record<string, Record<string, Entry>>>(areas: A): Merged<A[keyof A]> {
  const out: Record<string, Entry> = {}
  const home = new Map<string, string>()
  for (const [area, rows] of Object.entries(areas)) {
    for (const [key, entry] of Object.entries(rows)) {
      const other = home.get(key)
      if (other) throw new Error(`${key} is in both rows/${other}.ts and rows/${area}.ts`)
      home.set(key, area)
      out[key] = entry
    }
  }
  return out as Merged<A[keyof A]>
}

export function paneLabel(e: Entry): string {
  return `${e.decision} ${e.label}`
}

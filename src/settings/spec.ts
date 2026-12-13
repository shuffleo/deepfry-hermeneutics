import type { Ease } from "../model/ease.ts"

export type { Ease }

export type Unit = "ms" | "px" | "%" | "vw" | "x" | "fps" | "dB" | "°" | "Hz"

export type Spec =
  | { kind: "number"; min: number; max: number; step: number; unit?: Unit }
  | { kind: "boolean" }
  | { kind: "option"; options: readonly string[] }
  | { kind: "color" }
  | { kind: "ease" }
  // Shown, not edited, for values another tool owns.
  | { kind: "readonly" }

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
  { id: "IN", title: "Intro" },
  { id: "OT", title: "Outro" },
  { id: "PN", title: "Inspector" },
  { id: "ST", title: "Stats" },
  { id: "AU", title: "Audio" },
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

export function num(decision: string, label: string, range: { min: number; max: number; step: number; unit?: Unit } & Meta) {
  const { sub, ...rest } = range
  return { group: groupOf(decision), decision, label, kind: "number" as const, ...rest, ...(sub ? { sub } : {}) }
}

export function bool(decision: string, label: string) {
  return { group: groupOf(decision), decision, label, kind: "boolean" as const }
}

export function opt<const O extends readonly string[]>(decision: string, label: string, options: O, meta: Meta = {}) {
  return { group: groupOf(decision), decision, label, kind: "option" as const, options, ...meta }
}

export function color(decision: string, label: string) {
  return { group: groupOf(decision), decision, label, kind: "color" as const }
}

export function ease(decision: string, label: string) {
  return { group: groupOf(decision), decision, label, kind: "ease" as const }
}

export function readonly(decision: string, label: string) {
  return { group: groupOf(decision), decision, label, kind: "readonly" as const }
}

export function defineRegistry<const R extends Record<string, Entry>>(r: R): R {
  return r
}

export function paneLabel(e: Entry): string {
  return `${e.decision} ${e.label}`
}

import { formatAnchor } from "./anchor.ts"
import type { Note, NoteKind, StatLabel } from "./types.ts"

// A row kept as the file wrote it: Python writes 0.0 where JSON.stringify would write 0.
export class RawRow {
  constructor(readonly text: string) {}
}

// The layout analysis/ground/run.py writes: pretty JSON, with one compact line per row of each listed array, so a
// diff reads per finding or per box.
export function rowsJson(obj: Record<string, unknown>, rows: readonly string[]): string {
  const parts = Object.entries(obj).map(([key, value]) => {
    if (!rows.includes(key)) return `  ${JSON.stringify(key)}: ${JSON.stringify(value, null, 2).replaceAll("\n", "\n  ")}`
    const list = value as unknown[]
    if (list.length === 0) return `  ${JSON.stringify(key)}: []`
    return `  ${JSON.stringify(key)}: [\n${list.map((r) => `    ${r instanceof RawRow ? r.text : JSON.stringify(r)}`).join(",\n")}\n  ]`
  })
  return `{\n${parts.join(",\n")}\n}\n`
}

// Each row of a listed array as its own line of the file, when the file is in rowsJson's layout.
export function rawRows(text: string, key: string): RawRow[] | null {
  const lines = text.split("\n")
  const start = lines.indexOf(`  ${JSON.stringify(key)}: [`)
  if (start === -1) return lines.includes(`  ${JSON.stringify(key)}: []`) ? [] : null
  const end = lines.indexOf("  ]", start)
  if (end === -1) return null
  return lines.slice(start + 1, end).map((l) => new RawRow(l.trim().replace(/,$/, "")))
}

export type NoteRow = { N_Id: string; N_At: string; N_Kind: string; N_Body: string; N_Area?: Note["N_Area"] }

export function noteRow(n: Note): NoteRow {
  return { N_Id: n.N_Id, N_At: formatAnchor(n.N_At), N_Kind: n.N_Kind, N_Body: n.N_Body, ...(n.N_Area ? { N_Area: { ...n.N_Area } } : {}) }
}

export function labelRow(l: StatLabel): StatLabel {
  return {
    L_Id: l.L_Id,
    L_Name: l.L_Name,
    ...(l.L_NameHant ? { L_NameHant: l.L_NameHant } : {}),
    ...(l.L_NameZh ? { L_NameZh: l.L_NameZh } : {}),
    ...(l.L_Category ? { L_Category: l.L_Category } : {}),
    L_Kind: l.L_Kind,
    L_Src: l.L_Src,
    ...(l.L_Prompt ? { L_Prompt: l.L_Prompt } : {}),
    L_Color: l.L_Color,
  }
}

export const notesFileText = (noteKinds: readonly NoteKind[], notes: readonly Note[]) =>
  rowsJson({ noteKinds, notes: notes.map(noteRow) }, ["notes"])

// stats.json's events are written back as they were read, so a label edit leaves every box's line unchanged.
export const statsFileText = (statLabels: readonly StatLabel[], stats: readonly unknown[]) =>
  rowsJson({ statLabels: statLabels.map(labelRow), stats }, ["stats"])

// What Copy and Download export from a preview's draft, and what pnpm notes:import lands.
export const EXPORT_KIND = "hk-maxxing.annotations"
export type AnnotationsExport = {
  kind: typeof EXPORT_KIND
  schema: 1
  view: string
  base: string
  savedAt: string
  noteKinds: NoteKind[]
  notes: NoteRow[]
  statLabels: StatLabel[]
}

export function exportText(e: Omit<AnnotationsExport, "kind" | "schema" | "notes"> & { notes: readonly Note[] }): string {
  const file: AnnotationsExport = { kind: EXPORT_KIND, schema: 1, ...e, notes: e.notes.map(noteRow), statLabels: e.statLabels.map(labelRow) }
  return rowsJson(file, ["notes"])
}

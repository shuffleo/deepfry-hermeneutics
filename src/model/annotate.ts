import { compareAnchors } from "./anchor.ts"
import { checkRun } from "./tags.ts"
import { anchorAt, type Timeline } from "./timeline.ts"
import type { Anchor, Area, DetectRun, Ms, Note, NoteKind, StatLabel } from "./types.ts"

// Record makes a one-line finding; editing one in place may add paragraphs (DV6, DV7, default 8).
export type FieldMode = "record" | "edit"
export type FieldKey = "save" | "cancel" | "paragraph"

// The anchor a finding recorded at playhead t gets, in the hundredths the file keeps (formatAnchor floors the same
// way), so the finding is active at the frame it was recorded on.
export function stampAt(tl: Timeline, t: Ms): Anchor {
  const a = anchorAt(tl, t)
  return { round: a.round, pos: Math.floor(a.pos * 100 + 1e-9) / 100 }
}

export function oneLine(text: string): string {
  return text.replace(/[\r\n\u2028\u2029]+/g, " ")
}

type Press = { key: string; shiftKey: boolean; isComposing?: boolean }

export function fieldKey(mode: FieldMode, e: Press): FieldKey | null {
  if (e.isComposing) return null
  if (e.key === "Escape") return "cancel"
  if (e.key !== "Enter") return null
  return mode === "edit" && e.shiftKey ? "paragraph" : "save"
}

// A body's paragraphs are separated by blank lines in the file and by single line breaks in the field.
export function editText(body: string): string {
  return paragraphs(body).join("\n")
}

export function bodyOf(text: string, mode: FieldMode): string {
  if (mode === "record") return oneLine(text).trim()
  return paragraphs(text).join("\n\n")
}

const paragraphs = (text: string) =>
  text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)

export function nextNoteId(notes: readonly Note[]): string {
  const top = Math.max(0, ...notes.map((n) => /^n(\d+)$/.exec(n.N_Id)).map((m) => (m ? Number(m[1]) : 0)))
  return `n${String(top + 1).padStart(3, "0")}`
}

// The list stays sorted by anchor; a finding keeps its place among others on the same anchor, and a new one goes last.
export function saveNote(notes: readonly Note[], note: Note): Note[] {
  const at = notes.findIndex((n) => n.N_Id === note.N_Id)
  const next = at === -1 ? [...notes, note] : notes.map((n, i) => (i === at ? note : n))
  return next.map((n, i) => [n, i] as const).sort(([a, i], [b, j]) => compareAnchors(a.N_At, b.N_At) || i - j).map(([n]) => n)
}

export function removeNote(notes: readonly Note[], id: string): Note[] {
  return notes.filter((n) => n.N_Id !== id)
}

export type Diff = { added: string[]; changed: string[]; removed: string[] }

function diffBy<T>(before: readonly T[], after: readonly T[], id: (x: T) => string): Diff {
  const old = new Map(before.map((x) => [id(x), JSON.stringify(x)]))
  const now = new Set(after.map(id))
  return {
    added: after.filter((x) => !old.has(id(x))).map(id),
    changed: after.filter((x) => old.has(id(x)) && old.get(id(x)) !== JSON.stringify(x)).map(id),
    removed: before.map(id).filter((k) => !now.has(k)),
  }
}

export const diffNotes = (before: readonly Note[], after: readonly Note[]) => diffBy(before, after, (n) => n.N_Id)
export const diffLabels = (before: readonly StatLabel[], after: readonly StatLabel[]) => diffBy(before, after, (l) => l.L_Id)

// The parser holds every count label to the phrase the detection run boxed for it (D_Prompts), and the site's boxes
// to the review of that run. So a new label, a new phrase or a deleted label waits for pnpm analysis:ground and the
// review, and only a name or a color lands from the Labels folder. These are the parser's reasons the change adds.
export const RUN_FIRST = "A new label, a new phrase or a deletion waits for pnpm analysis:ground and the review."
export function runFirst(run: DetectRun, committed: readonly StatLabel[], next: readonly StatLabel[]): string[] {
  const issuesOf = (labels: readonly StatLabel[]) => {
    const issues: string[] = []
    checkRun(issues, "", run, labels)
    return issues
  }
  const had = new Set(issuesOf(committed))
  return issuesOf(next).filter((i) => !had.has(i))
}

const round4 = (n: number) => Math.round(n * 1e4) / 1e4
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

// The loupe's spot as a note's area: the centre as shares of the frame's width and height, the radius as a share of
// its width, which is what the stage draws from and what the parser checks.
export function captureArea(spot: Area, cfg: { zoomMax: number }): Area {
  return {
    x: round4(clamp(spot.x, 0, 1)),
    y: round4(clamp(spot.y, 0, 1)),
    r: round4(clamp(spot.r, 1e-4, 0.5)),
    zoom: Math.round(clamp(spot.zoom, 1, cfg.zoomMax) * 100) / 100,
  }
}

// An id the parser accepts, from the label's name, that no label or tag already has.
export function labelId(name: string, labels: readonly StatLabel[]): string {
  const slug =
    name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "label"
  const taken = new Set(labels.map((l) => l.L_Id))
  if (!taken.has(slug)) return slug
  for (let i = 2; ; i++) if (!taken.has(`${slug}-${i}`)) return `${slug}-${i}`
}

export type AnnotationFiles = { noteKinds: NoteKind[]; notes: Note[]; statLabels: StatLabel[] }

// FNV-1a over the committed findings and labels: a draft made against one commit is never applied over another.
export function contentHash(files: AnnotationFiles): string {
  const text = JSON.stringify([files.noteKinds, files.notes, files.statLabels])
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(16).padStart(8, "0")
}

export const DRAFT_PREFIX = "hk-maxxing:draft:"
export const draftKey = (view: string, hash: string) => `${DRAFT_PREFIX}${view}:${hash}`

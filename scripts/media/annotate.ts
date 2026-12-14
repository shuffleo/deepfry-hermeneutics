// Lands findings and count labels in a view's content files: for the dev server's endpoint (DV7) and for
// pnpm notes:import. Every write is the whole view's content passing parseContent first, in run.py's layout.
import { readFile, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import * as v from "valibot"
import { diffLabels, diffNotes, type Diff } from "../../src/model/annotate"
import { EXPORT_KIND, notesFileText, rawRows, RawRow, statsFileText } from "../../src/model/files"
import { ContentError, ContentNotesS, ContentStatsS, parseContent } from "../../src/model/schema"
import type { NoteKind, StatLabel } from "../../src/model/types"
import { CONTENT_DIR } from "./paths"

// Tests and the dev server spec point the writes at a copy.
export const annotationsDir = (env: NodeJS.ProcessEnv = process.env) => env.HK_CONTENT_DIR ?? CONTENT_DIR

export class LandError extends Error {
  readonly issues: string[]
  constructor(issues: string[]) {
    super(issues.join("\n"))
    this.name = "LandError"
    this.issues = issues
  }
}

const VIEW_KEY = /^[a-z0-9][a-z0-9.-]*$/

type Folder = { view: string; dir: string; rel: string }

// The folder a view's notes and stats live in, from a key checked against the content folder; never a path the
// caller wrote.
async function folderOf(root: string, view: unknown): Promise<Folder> {
  if (typeof view !== "string" || !VIEW_KEY.test(view)) throw new LandError([`${JSON.stringify(view)} is not a view key`])
  const own = path.join(root, view, "view.json")
  if (!(await isFile(own))) throw new LandError([`content/${view}/view.json does not exist`])
  const from = (JSON.parse(await readFile(own, "utf8")) as { V_From?: string }).V_From ?? view
  if (!VIEW_KEY.test(from)) throw new LandError([`content/${view}/view.json: V_From ${JSON.stringify(from)} is not a view key`])
  return { view, dir: path.join(root, from), rel: `content/${from}` }
}

const isFile = (file: string) => stat(file).then((s) => s.isFile(), () => false)
const readJson = async (file: string): Promise<unknown> => JSON.parse(await readFile(file, "utf8"))

async function readFiles(root: string, f: Folder) {
  return {
    view: await readJson(path.join(root, f.view, "view.json")),
    frames: await readJson(path.join(f.dir, "frames.json")),
    notes: await readJson(path.join(f.dir, "notes.json")),
    stats: await readJson(path.join(f.dir, "stats.json")),
    tags: await readJson(path.join(f.dir, "tags.json")),
    measures: await readJson(path.join(f.dir, "measures.json")),
    metrics: await readJson(path.join(root, "metrics.json")),
  }
}

export type ViewAnnotations = { view: string; noteKinds: NoteKind[]; notes: v.InferInput<typeof ContentNotesS>["notes"]; statLabels: StatLabel[] }

// The findings and count labels as committed, in the files' own shape, for the dev chunk to show over a manifest
// that pnpm media:stills has not rebuilt yet.
export async function readAnnotations(root: string, view: unknown): Promise<ViewAnnotations> {
  const f = await folderOf(root, view)
  const notes = (await readJson(path.join(f.dir, "notes.json"))) as ViewAnnotations
  const stats = (await readJson(path.join(f.dir, "stats.json"))) as { statLabels: StatLabel[] }
  return { view: f.view, noteKinds: notes.noteKinds, notes: notes.notes, statLabels: stats.statLabels }
}

export type Landed = { path: string; changes: string[] }

export type Change = { notes?: unknown; statLabels?: unknown }

// Writes the view's notes.json and stats.json label list, dropping the boxes of a label that goes. Nothing is written
// unless the whole view parses with the change in it.
export async function land(root: string, view: unknown, change: Change): Promise<Landed[]> {
  const f = await folderOf(root, view)
  const files = await readFiles(root, f)
  const before = { notes: v.parse(ContentNotesS, files.notes), stats: v.parse(ContentStatsS, files.stats) }
  const events = await statRows(path.join(f.dir, "stats.json"))

  const next = { ...files }
  let keptRows = events.map((e) => e.row)
  if (change.notes !== undefined) next.notes = { noteKinds: (files.notes as { noteKinds: unknown }).noteKinds, notes: change.notes }
  if (change.statLabels !== undefined) {
    const kept = new Set(Array.isArray(change.statLabels) ? change.statLabels.map((l: { L_Id?: unknown }) => l?.L_Id) : [])
    const keep = events.filter((e) => kept.has(e.value.S_Label))
    keptRows = keep.map((e) => e.row)
    next.stats = { statLabels: change.statLabels, stats: keep.map((e) => e.value) }
  }

  let content
  try {
    content = parseContent(next)
  } catch (err) {
    if (err instanceof ContentError) throw new LandError(err.issues)
    throw err
  }
  const labels = content.statLabels.filter((l) => l.L_Kind === "count")
  const notCount = v.parse(ContentStatsS, next.stats).statLabels.filter((l) => l.L_Kind !== "count")
  if (notCount.length) throw new LandError(notCount.map((l) => `stats.json statLabels: ${l.L_Id} is a ${l.L_Kind} label; stats.json holds count labels`))

  const landed: Landed[] = []
  if (change.notes !== undefined) {
    const text = notesFileText(content.noteKinds, content.notes)
    const diff = diffNotes(before.notes.notes, content.notes)
    landed.push(await write(path.join(f.dir, "notes.json"), `${f.rel}/notes.json`, text, describe(diff, "finding")))
  }
  if (change.statLabels !== undefined) {
    const text = statsFileText(labels, keptRows)
    const diff = diffLabels(before.stats.statLabels, labels)
    const boxes = (id: string) => events.filter((e) => e.value.S_Label === id).length
    const lines = describe(diff, "label", (id) => (boxes(id) ? ` and its ${boxes(id)} boxes` : ""))
    landed.push(await write(path.join(f.dir, "stats.json"), `${f.rel}/stats.json`, text, lines))
  }
  return landed
}

type StatRow = { value: { S_Label?: unknown }; row: RawRow | unknown }

// stats.json's events with each one's line as written, so rewriting the label list leaves every box's line alone.
async function statRows(file: string): Promise<StatRow[]> {
  const text = await readFile(file, "utf8")
  const values = (JSON.parse(text) as { stats: { S_Label?: unknown }[] }).stats
  const rows = rawRows(text, "stats")
  const lines = rows?.length === values.length && rows.every((r, i) => r.text.length && JSON.stringify(JSON.parse(r.text)) === JSON.stringify(values[i])) ? rows : null
  return values.map((value, i) => ({ value, row: lines ? lines[i] : value }))
}

async function write(file: string, rel: string, text: string, changes: string[]): Promise<Landed> {
  if ((await readFile(file, "utf8")) !== text) await writeFile(file, text)
  return { path: rel, changes }
}

// What pnpm notes:import and the dev server's log print for a landing.
export function formatLanded(landed: readonly Landed[]): string[] {
  return landed.flatMap((l) => (l.changes.length ? [`${l.path}:`, ...l.changes.map((c) => `- ${c}`)] : [`${l.path} already matches.`]))
}

function describe(diff: Diff, what: string, removed: (id: string) => string = () => ""): string[] {
  return [
    ...diff.added.map((id) => `added ${what} ${id}`),
    ...diff.changed.map((id) => `changed ${what} ${id}`),
    ...diff.removed.map((id) => `removed ${what} ${id}${removed(id)}`),
  ]
}

const ExportS = v.object({
  kind: v.literal(EXPORT_KIND, `not an annotations export (kind should be "${EXPORT_KIND}")`),
  schema: v.literal(1, "schema should be 1"),
  view: v.string(),
  base: v.string(),
  notes: v.array(v.unknown()),
  statLabels: v.array(v.unknown()),
})

// An export from a preview's draft (Copy or Download in the pane), checked, then landed like the dev server's saves.
export async function landExport(root: string, text: string): Promise<Landed[]> {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (err) {
    throw new LandError([`not JSON: ${err instanceof Error ? err.message : String(err)}`])
  }
  const parsed = v.safeParse(ExportS, json)
  if (!parsed.success) throw new LandError(parsed.issues.map((i) => `${v.getDotPath(i) ?? "(root)"}: ${i.message}`))
  return land(root, parsed.output.view, { notes: parsed.output.notes, statLabels: parsed.output.statLabels })
}

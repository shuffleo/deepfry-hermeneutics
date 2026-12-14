import { useSyncExternalStore } from "react"
import { annotationsOf, type Annotations } from "@/app/annotate"
import { diffLabels, diffNotes, type Diff } from "@/model/annotate"
import { labelRow, noteRow } from "@/model/files"
import type { ViewManifest } from "@/model/types"
import { countLabels, writeDraft } from "./drafts"
import { DEV_ROUTES, type SaveReply } from "./routes"

export type SaveResult = { ok: boolean; message: string; lines: string[] }

// DV8: under pnpm dev a save rewrites the repo's files through the dev server; on a preview it keeps a draft.
export const SAVES_TO: "repo" | "draft" = import.meta.env.DEV ? "repo" : "draft"
export const DRAFT_MESSAGE = "Draft in this browser. Export to keep it."

let status: SaveResult | null = null
const listeners = new Set<() => void>()
export const saveStatus = {
  get: () => status,
  set(next: SaveResult | null) {
    status = next
    for (const fn of listeners) fn()
  },
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
}
export const useSaveStatus = () => useSyncExternalStore(saveStatus.subscribe, saveStatus.get, saveStatus.get)

// Saves run one at a time in the order they were made, each from the state the saves before it leave, so the files
// end as the last one says. The list on screen takes a save once it lands, unless a later one is already queued:
// cancelling mid-save queues the state from before it, and nothing flashes in between.
let chain: Promise<unknown> = Promise.resolve()
let queued = 0
let head: Annotations | null = null

export function save(manifest: ViewManifest, change: (base: Annotations) => Partial<Annotations>): Promise<SaveResult> {
  const live = annotationsOf(manifest)
  const base = head ?? live.get()
  const next = { ...base, ...change(base) }
  head = next
  const id = ++queued
  const run = async (): Promise<SaveResult> => {
    const result = await persist(manifest, base, next).catch((err: unknown) => notSaved([err instanceof Error ? err.message : String(err)]))
    if (id === queued) {
      head = null
      if (result.ok) live.set(next)
    }
    saveStatus.set(result)
    return result
  }
  const p = chain.then(run, run)
  chain = p
  return p
}

async function persist(manifest: ViewManifest, base: Annotations, next: Annotations): Promise<SaveResult> {
  if (SAVES_TO === "draft") {
    writeDraft(manifest, next)
    const since = { notes: diffNotes(manifest.notes, next.notes), labels: diffLabels(countLabels(manifest.statLabels), countLabels(next.statLabels)) }
    return { ok: true, message: DRAFT_MESSAGE, lines: [...lines(since.notes, "finding"), ...lines(since.labels, "label")] }
  }
  const view = manifest.view.V_Key
  const out: SaveResult[] = []
  if (next.notes !== base.notes) out.push(await post(DEV_ROUTES.notes, { view, notes: next.notes.map(noteRow) }))
  if (next.statLabels !== base.statLabels) out.push(await post(DEV_ROUTES.labels, { view, statLabels: countLabels(next.statLabels).map(labelRow) }))
  const failed = out.find((r) => !r.ok)
  if (failed) return failed
  return out.length === 1 ? out[0]! : { ok: true, message: out.map((r) => r.message).join(" "), lines: out.flatMap((r) => r.lines) }
}

async function post(route: string, body: unknown): Promise<SaveResult> {
  const res = await fetch(route, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  const reply = (await res.json()) as SaveReply
  if (!reply.ok) return notSaved(reply.errors)
  return { ok: true, message: `Saved to ${reply.path}`, lines: reply.changes }
}

const notSaved = (errors: string[]): SaveResult => ({ ok: false, message: "Not saved.", lines: errors })

const lines = (d: Diff, what: string) => [
  ...d.added.map((id) => `added ${what} ${id}`),
  ...d.changed.map((id) => `changed ${what} ${id}`),
  ...d.removed.map((id) => `removed ${what} ${id}`),
]

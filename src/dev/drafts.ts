import * as v from "valibot"
import type { Annotations } from "@/app/annotate"
import { contentHash, DRAFT_PREFIX, draftKey } from "@/model/annotate"
import { EXPORT_KIND, exportText, labelRow } from "@/model/files"
import { ContentNotesS, ContentStatsS } from "@/model/schema"
import type { StatLabel, ViewManifest } from "@/model/types"

// DV8: a preview cannot write the repo, so each save keeps the findings and Leo's labels as a draft in this browser,
// keyed by the view and the committed files' hash. Copy and Download export it for pnpm notes:import.

export const countLabels = (labels: readonly StatLabel[]) => labels.filter((l) => l.L_Kind === "count")

export function committedHash(manifest: ViewManifest): string {
  return contentHash({ noteKinds: manifest.noteKinds, notes: manifest.notes, statLabels: countLabels(manifest.statLabels).map(labelRow) })
}

const DraftS = v.object({
  kind: v.literal(EXPORT_KIND),
  view: v.string(),
  base: v.string(),
  savedAt: v.string(),
  notes: ContentNotesS.entries.notes,
  statLabels: ContentStatsS.entries.statLabels,
})

export type Draft = { key: string; savedAt: string; notes: Annotations["notes"]; labels: StatLabel[] }

function read(key: string): Draft | null {
  try {
    const text = localStorage.getItem(key)
    if (!text) return null
    const d = v.safeParse(DraftS, JSON.parse(text))
    return d.success ? { key, savedAt: d.output.savedAt, notes: d.output.notes, labels: d.output.statLabels } : null
  } catch {
    return null
  }
}

export const currentDraft = (manifest: ViewManifest) => read(draftKey(manifest.view.V_Key, committedHash(manifest)))

// Drafts of this view made against another commit's files.
export function staleDrafts(manifest: ViewManifest): Draft[] {
  const current = draftKey(manifest.view.V_Key, committedHash(manifest))
  const prefix = `${DRAFT_PREFIX}${manifest.view.V_Key}:`
  const keys: string[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(prefix) && k !== current) keys.push(k)
    }
  } catch {
    return []
  }
  return keys.map(read).filter((d): d is Draft => d !== null)
}

export function exportOf(manifest: ViewManifest, a: Annotations, savedAt = new Date().toISOString()): string {
  return exportText({
    view: manifest.view.V_Key,
    base: committedHash(manifest),
    savedAt,
    noteKinds: manifest.noteKinds,
    notes: a.notes,
    statLabels: countLabels(a.statLabels),
  })
}

export function writeDraft(manifest: ViewManifest, a: Annotations): void {
  localStorage.setItem(draftKey(manifest.view.V_Key, committedHash(manifest)), exportOf(manifest, a))
}

export function removeDraft(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // Private browsing can refuse writes; the draft goes with the session.
  }
}

// A draft's labels replace the committed count labels; the RAM++ tags stay the manifest's.
export function withLabels(manifest: ViewManifest, labels: readonly StatLabel[]): StatLabel[] {
  return [...countLabels(labels), ...manifest.statLabels.filter((l) => l.L_Kind !== "count")]
}

export const exportFileName = (view: string, at = new Date()) => `${view}.annotations.${at.toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`

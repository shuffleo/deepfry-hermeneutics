import { useEffect, useSyncExternalStore } from "react"
import * as v from "valibot"
import { annotationsOf, setAnnotate } from "@/app/annotate"
import { useEditor } from "@/app/context"
import { ContentNotesS, ContentStatsS } from "@/model/schema"
import type { ViewManifest } from "@/model/types"
import { useSetting } from "@/settings/store"
import { currentDraft, staleDrafts, withLabels, type Draft } from "./drafts"
import { devFlag } from "./flag"
import { useDevMode } from "./mode"
import { DEV_ROUTES } from "./routes"
import { SAVES_TO } from "./saves"

// DV5, default 7: Record and editing in place are the desktop's (a fine pointer and the split arrangement), in
// developer mode, or for every desktop visitor with record.public on.
export function useEditable(): boolean {
  const { arrangement } = useEditor()
  const on = useDevMode()
  const open = useSetting("record.public")
  return arrangement.pointer === "fine" && arrangement.layout === "split" && ((devFlag(location.search) && on) || open)
}

// DV7, DV8: while editing is possible, the list shows what the last save left: the files under pnpm dev, which
// can be ahead of a manifest pnpm media:stills has not rebuilt, or this browser's draft on a preview.
export function useAnnotationSession() {
  const { manifest } = useEditor()
  const editable = useEditable()
  useEffect(() => {
    setAnnotate(editable ? { editable } : { editable, editing: null })
    if (editable) void loadOnce(manifest)
  }, [editable, manifest])
}

const loaded = new WeakSet<ViewManifest>()

async function loadOnce(manifest: ViewManifest) {
  if (loaded.has(manifest)) return
  loaded.add(manifest)
  const live = annotationsOf(manifest)
  if (SAVES_TO === "repo") {
    const res = await fetch(`${DEV_ROUTES.annotations}?view=${encodeURIComponent(manifest.view.V_Key)}`)
    if (!res.ok) return
    const files = v.safeParse(FilesS, await res.json())
    if (files.success) live.set({ notes: files.output.notes, statLabels: withLabels(manifest, files.output.statLabels) })
    return
  }
  const draft = currentDraft(manifest)
  if (draft) live.set({ notes: draft.notes, statLabels: withLabels(manifest, draft.labels) })
  stale.set(staleDrafts(manifest))
}

const FilesS = v.object({ notes: ContentNotesS.entries.notes, statLabels: ContentStatsS.entries.statLabels })

// Drafts made against an earlier commit's files, for the pane to offer to keep or discard.
let staleList: Draft[] = []
const listeners = new Set<() => void>()
export const stale = {
  get: () => staleList,
  set(next: Draft[]) {
    staleList = next
    for (const fn of listeners) fn()
  },
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
}
export const useStaleDrafts = () => useSyncExternalStore(stale.subscribe, stale.get, stale.get)

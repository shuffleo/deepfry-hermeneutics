import { useMemo, useSyncExternalStore } from "react"
import { isPublicLabel } from "@/model/labels"
import type { Anchor, Note, StatLabel, ViewManifest } from "@/model/types"
import { useEditor } from "./context"

type Store<T> = { get(): T; set(next: T): void; subscribe(fn: () => void): () => void }

function store<T>(initial: T): Store<T> {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next) {
      if (next === value) return
      value = next
      for (const fn of listeners) fn()
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}

// The findings and labels on screen: the manifest's, until developer mode saves an edit or applies a draft (DV6 to
// DV8). The site without developer mode never changes them.
export type Annotations = { notes: Note[]; statLabels: StatLabel[] }

const live = new WeakMap<ViewManifest, Store<Annotations>>()

export function annotationsOf(manifest: ViewManifest): Store<Annotations> {
  let s = live.get(manifest)
  if (!s) live.set(manifest, (s = store({ notes: manifest.notes, statLabels: manifest.statLabels })))
  return s
}

export function useAnnotations(): Annotations {
  const s = annotationsOf(useEditor().manifest)
  return useSyncExternalStore(s.subscribe, s.get, s.get)
}

export const useNotes = () => useAnnotations().notes

// For public display; authoring and persistence read the full annotations.
export function useLabels() {
  const { statLabels } = useAnnotations()
  return useMemo(() => statLabels.filter(isPublicLabel), [statLabels])
}

// DV6, DV7: the finding open in the list, if any. Record opens a new one at its stamp; a double tap or E opens one in
// place. Only the dev chunk opens one, so the list loads the editor only then.
export type Editing = { mode: "record"; at: Anchor } | { mode: "edit"; id: string }

export type AnnotateState = {
  // Record shows (DV5), so a finding opens for editing on a double tap or E.
  editable: boolean
  // Record is on screen; N presses it.
  record: (() => void) | null
  editing: Editing | null
}

export const annotate = store<AnnotateState>({ editable: false, record: null, editing: null })

export function useAnnotate(): AnnotateState {
  return useSyncExternalStore(annotate.subscribe, annotate.get, annotate.get)
}

export function setAnnotate(patch: Partial<AnnotateState>) {
  annotate.set({ ...annotate.get(), ...patch })
}

export function editFinding(id: string) {
  if (annotate.get().editable) setAnnotate({ editing: { mode: "edit", id } })
}

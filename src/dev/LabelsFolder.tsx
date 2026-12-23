import { useEffect, useState } from "react"
import { Pane as Tweakpane, type ButtonApi } from "tweakpane"
import { useAnnotations } from "@/app/annotate"
import { useEditor } from "@/app/context"
import { labelId, RUN_FIRST, runFirst } from "@/model/annotate"
import type { StatLabel } from "@/model/types"
import { countLabels, withLabels } from "./drafts"
import { save, saveStatus } from "./saves"

// Survives the folder rebuilding after each save.
const open = new Set<string>()
const CONFIRM_MS = 4000
// Radix's step 9 hues the four labels don't use yet, for a new label to start from.
const PALETTE = ["#e5484d", "#12a594", "#8e4ec6", "#0090ff", "#f76b15", "#978365", "#d6409f", "#3e63dd", "#ffc53d", "#30a46c"]

const phraseOf = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ")

// DV8: Leo's count labels, each with its name, color and Grounding DINO phrase. A name or a color saves at once. New
// label, a phrase and a deletion (after a second press, since its boxes go with it) are refused with the parser's
// reason until the detection run has boxed them, so no draft or file holds a change that cannot land.
export function LabelsFolder() {
  const { manifest } = useEditor()
  const { statLabels: labels } = useAnnotations()
  const [host, setHost] = useState<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!host) return
    const mine = countLabels(labels)
    const pane = new Tweakpane({ container: host, title: `Labels (${mine.length})`, expanded: open.has("labels") })
    pane.on("fold", (ev) => (ev.expanded ? open.add("labels") : open.delete("labels")))
    const timers: ReturnType<typeof setTimeout>[] = []

    const refuse = (lines: string[]) => {
      saveStatus.set({ ok: false, message: "Not saved.", lines })
      return false
    }
    const commit = (next: StatLabel[], problem?: string): boolean => {
      if (problem) return refuse([problem])
      const all = withLabels(manifest, next)
      if (!manifest.run) return refuse([RUN_FIRST])
      const waits = runFirst(manifest.run, manifest.statLabels, all)
      if (waits.length) return refuse([RUN_FIRST, ...waits])
      void save(manifest, () => ({ statLabels: all }))
      return true
    }
    const edit = (id: string, patch: Partial<StatLabel>) => commit(mine.map((l) => (l.L_Id === id ? { ...l, ...patch } : l)))

    for (const l of mine) {
      const key = `label:${l.L_Id}`
      const f = pane.addFolder({ title: l.L_Name, expanded: open.has(key) })
      f.on("fold", (ev) => (ev.expanded ? open.add(key) : open.delete(key)))
      const params = { name: l.L_Name, phrase: l.L_Prompt ?? "", color: l.L_Color }
      f.addBinding(params, "name", { label: "Name" }).on("change", (ev) => {
        const name = ev.value.trim()
        if (name === l.L_Name) return
        if (!name) return commit(mine, `${l.L_Id} needs a name.`)
        edit(l.L_Id, { L_Name: name })
      })
      const phraseField = f.addBinding(params, "phrase", { label: "Phrase" })
      phraseField.on("change", (ev) => {
        const phrase = phraseOf(ev.value)
        if (phrase === l.L_Prompt) return
        const saved = phrase ? edit(l.L_Id, { L_Prompt: phrase }) : commit(mine, `${l.L_Id} needs a phrase for Grounding DINO.`)
        if (saved) return
        params.phrase = l.L_Prompt ?? ""
        phraseField.refresh()
      })
      f.addBinding(params, "color", { label: "Color", view: "color" }).on("change", (ev) => {
        if (ev.last && ev.value !== l.L_Color) edit(l.L_Id, { L_Color: ev.value })
      })
      const boxes = manifest.stats.filter((s) => s.S_Label === l.L_Id).length
      const title = boxes ? `Delete it and its ${boxes} boxes` : "Delete"
      const del: ButtonApi = f.addButton({ title, label: l.L_Id })
      let armed = false
      del.on("click", () => {
        if (boxes && !armed) {
          armed = true
          del.title = `Press again to delete ${boxes} boxes`
          timers.push(
            setTimeout(() => {
              armed = false
              del.title = title
            }, CONFIRM_MS),
          )
          return
        }
        if (commit(mine.filter((x) => x.L_Id !== l.L_Id))) return
        armed = false
        del.title = title
      })
    }

    const fresh = pane.addFolder({ title: "New label", expanded: open.has("new") })
    fresh.on("fold", (ev) => (ev.expanded ? open.add("new") : open.delete("new")))
    const draft = { name: "", phrase: "", color: PALETTE.find((c) => !mine.some((l) => l.L_Color === c)) ?? PALETTE[0]! }
    fresh.addBinding(draft, "name", { label: "Name" })
    fresh.addBinding(draft, "phrase", { label: "Phrase" })
    fresh.addBinding(draft, "color", { label: "Color", view: "color" })
    fresh.addButton({ title: "Add label" }).on("click", () => {
      const name = draft.name.trim()
      const phrase = phraseOf(draft.phrase || draft.name)
      if (!name) return commit(mine, "A new label needs a name.")
      const label: StatLabel = { L_Id: labelId(name, labels), L_Name: name, L_Kind: "count", L_Src: "hand", L_Prompt: phrase, L_Color: draft.color }
      commit([...mine, label])
    })

    return () => {
      for (const t of timers) clearTimeout(t)
      pane.dispose()
    }
  }, [host, labels, manifest])

  return <div ref={setHost} data-pane-tweakpane data-pane-labels />
}

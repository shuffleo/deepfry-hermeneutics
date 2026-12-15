import { useEffect } from "react"
import { registerShortcut } from "@ui-sdk/react/shortcuts"
import { annotate, editFinding } from "../annotate"
import type { Keyed } from "../parts"

// The finding E opens: the focused row, or else the first finding lit at the playhead.
function findingToEdit(): string | null {
  const row = (el: Element | null | undefined) => (el instanceof HTMLElement ? (el.dataset.row ?? null) : null)
  return (
    row(document.activeElement?.closest('button[data-part="finding"][data-row]')) ??
    row(document.querySelector('button[data-part="finding"][aria-current="true"]'))
  )
}

// DV6, DV7: N presses Record while it shows, and E opens a finding in place, the keyboard's double tap. Neither runs
// while a finding is open, and both stay letters in a text field.
function AnnotateKeys() {
  useEffect(() => {
    const idle = () => annotate.get().editing === null
    const offRecord = registerShortcut("n", () => annotate.get().record?.(), { description: "Record a finding", when: () => idle() && annotate.get().record !== null })
    const offEdit = registerShortcut(
      "e",
      () => {
        const id = findingToEdit()
        if (id) editFinding(id)
      },
      { description: "Edit a finding", when: () => idle() && annotate.get().editable },
    )
    return () => {
      offRecord()
      offEdit()
    }
  }, [])
  return null
}

// DV9: the production build has no Record and no editing, so it registers neither key.
export const part: Keyed = { order: 80, Component: __HK_DEVMODE__ ? AnnotateKeys : () => null }

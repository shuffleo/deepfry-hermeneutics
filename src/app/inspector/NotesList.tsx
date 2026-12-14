import { useEffect, useMemo, useRef } from "react"
import { compareAnchors } from "@/model/anchor"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { useInspector } from "./inspect"
import { NoteItem } from "./NoteItem"
import { useActiveNote } from "./playhead"
import { ScrollList } from "./ScrollList"

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

// Scrolls the viewport just enough to show the row, clear of the blur over the list's end.
function keepInView(viewport: HTMLElement, row: HTMLElement, blurShare: number) {
  const v = viewport.getBoundingClientRect()
  const r = row.getBoundingClientRect()
  const bottom = v.bottom - v.height * blurShare
  const by = r.top < v.top ? r.top - v.top : r.bottom > bottom ? r.bottom - bottom : 0
  if (by) viewport.scrollBy({ top: by, behavior: matchMedia(REDUCED_MOTION).matches ? "instant" : "smooth" })
}

// Notes in anchor order. A tap fast-scrubs to the note (PN3), and with panel.follow on the note at the playhead stays
// in view as playback reaches it (PN2).
export function NotesList() {
  const { manifest, timeline } = useEditor()
  const inspector = useInspector()
  const active = useActiveNote()
  const follow = useSetting("panel.follow")
  const blur = useSetting("delight.blur")
  const blurHeight = useSetting("delight.blurHeight")
  const viewport = useRef<HTMLDivElement>(null)
  const kinds = useMemo(() => new Map(manifest.noteKinds.map((k) => [k.K_Id, k])), [manifest.noteKinds])
  const notes = useMemo(() => [...manifest.notes].sort((a, b) => compareAnchors(a.N_At, b.N_At)), [manifest.notes])

  useEffect(() => {
    const el = viewport.current
    const row = active && el?.querySelector<HTMLElement>(`[data-note="${active}"]`)
    if (follow && el && row) keepInView(el, row, blur ? blurHeight / 100 : 0)
  }, [active, follow, blur, blurHeight])

  if (!notes.length) return <p data-part="empty">No notes on this view yet.</p>
  return (
    <ScrollList part="notes-list" viewport={viewport}>
      <ul data-part="list">
        {notes.map((n) => (
          <NoteItem key={n.N_Id} note={n} kind={kinds.get(n.N_Kind)} timeline={timeline} active={n.N_Id === active} onTap={inspector.tapNote} />
        ))}
      </ul>
    </ScrollList>
  )
}

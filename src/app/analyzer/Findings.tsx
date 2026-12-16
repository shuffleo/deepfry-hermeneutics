import { lazy, Suspense, useMemo, useRef, type MouseEvent } from "react"
import { Lcd } from "@/kit/ui/lcd"
import { compareAnchors } from "@/model/anchor"
import { findingOrder } from "@/model/notes"
import type { Anchor, Note } from "@/model/types"
import { useSetting } from "@/settings/store"
import { editFinding, useAnnotate, useNotes, type Editing } from "../annotate"
import { useFollow } from "./follow"
import { useInspector } from "./inspect"
import { useActiveFindings } from "./playhead"
import { ScrollList } from "./ScrollList"

// Only developer mode opens a finding, so the editor's chunk loads then and never for a viewer. The production build
// leaves it out (DV9).
const FindingEditor = __HK_DEVMODE__ ? lazy(() => import("@/dev/FindingEditor")) : null

const frameOf = (a: Anchor) => `${String(a.round).padStart(2, "0")}${a.pos > 0 ? "+" : ""}`

export const NEW_ROW = "new"

// PN2, PN11: Leo's findings on the kit's LCD under FRAME and FINDING heads. Every finding on the anchor the playhead
// has reached is lit in the accent, and the list follows them. A tap goes to the finding's frame and, when it marks
// an area, opens the loupe there. In developer mode a double tap opens a finding in place (DV7), and Record opens a
// new one at its frame (DV6).
export function Findings() {
  const notes = useNotes()
  const { editable, editing } = useAnnotate()
  const inspector = useInspector()
  const active = useActiveFindings()
  const doubleTapMs = useSetting("record.doubleTapMs")
  const lit = useMemo(() => new Set(active ? active.split(" ") : []), [active])
  const ordered = useMemo(() => findingOrder(notes), [notes])
  const viewport = useRef<HTMLDivElement>(null)
  const lastTap = useRef<{ id: string; t: number } | null>(null)
  const openRow = editing && (editing.mode === "record" ? NEW_ROW : editing.id)
  useFollow(viewport, openRow ?? (active ? active.split(" ")[0]! : null))

  const tap = (n: Note) => (e: MouseEvent) => {
    inspector.tapNote(n)
    if (!editable) return
    const last = lastTap.current
    if (last?.id === n.N_Id && e.timeStamp - last.t <= doubleTapMs) {
      lastTap.current = null
      editFinding(n.N_Id)
    } else lastTap.current = { id: n.N_Id, t: e.timeStamp }
  }

  const at = editing?.mode === "record" ? insertAt(ordered, editing.at) : -1
  const rows = ordered.map((n) =>
    editing?.mode === "edit" && editing.id === n.N_Id ? (
      <OpenRow key={n.N_Id} row={n.N_Id} at={n.N_At} editing={editing} note={n} />
    ) : (
      <li key={n.N_Id}>
        <button
          type="button"
          data-part="finding"
          data-row={n.N_Id}
          aria-current={lit.has(n.N_Id) ? "true" : undefined}
          aria-keyshortcuts={editable ? "E" : undefined}
          onClick={tap(n)}
        >
          <span data-part="row-frame">{frameOf(n.N_At)}</span>
          <span data-part="row-text">
            {n.N_Body.split(/\n+/).map((p, i) => (
              <span key={i} data-part="paragraph">
                {p}
              </span>
            ))}
          </span>
        </button>
      </li>
    ),
  )
  if (editing?.mode === "record") rows.splice(at, 0, <OpenRow key={NEW_ROW} row={NEW_ROW} at={editing.at} editing={editing} />)

  return (
    <Lcd data-part="findings" size="md">
      <div data-part="findings-head" aria-hidden>
        <span>Frame</span>
        <span>Finding</span>
      </div>
      <ScrollList part="finding-scroll" viewport={viewport} end="none">
        <ol data-part="finding-list" aria-label="Findings">
          {rows}
        </ol>
      </ScrollList>
    </Lcd>
  )
}

// A new finding goes after every finding on or before its anchor, where saving puts it.
const insertAt = (ordered: readonly Note[], at: Anchor) => {
  const i = ordered.findIndex((n) => compareAnchors(n.N_At, at) > 0)
  return i === -1 ? ordered.length : i
}

function OpenRow({ row, at, editing, note }: { row: string; at: Anchor; editing: Editing; note?: Note }) {
  if (!FindingEditor) return null
  return (
    <li>
      <div data-part="finding" data-row={row} data-editing={editing.mode}>
        <span data-part="row-frame">{frameOf(at)}</span>
        <Suspense fallback={<span data-part="row-text">{note?.N_Body}</span>}>
          <FindingEditor editing={editing} note={note} />
        </Suspense>
      </div>
    </li>
  )
}

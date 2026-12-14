import type { CSSProperties } from "react"
import { msOf, timecode, type Timeline } from "@/model/timeline"
import type { Note, NoteKind } from "@/model/types"
import { Icon } from "../icons/Icon"

export const firstLine = (body: string) => body.split("\n", 1)[0]!

// PN5: a note as a button at least 40 px tall: its timecode, a chip in its kind's color with the kind in words, the
// first line of its body, and filter_center_focus when it has an area to look at.
export function NoteItem({ note, kind, timeline, active, onTap }: { note: Note; kind?: NoteKind; timeline: Timeline; active: boolean; onTap: (note: Note) => void }) {
  return (
    <li>
      <button type="button" data-part="note-row" data-note={note.N_Id} aria-current={active || undefined} onClick={() => onTap(note)}>
        <NoteFace note={note} kind={kind} timeline={timeline} />
      </button>
    </li>
  )
}

// What a row shows, and the phone card too.
export function NoteFace({ note, kind, timeline }: { note: Note; kind?: NoteKind; timeline: Timeline }) {
  return (
    <>
      <span data-part="note-time">{timecode(timeline, msOf(timeline, note.N_At))}</span>
      <span data-part="note-kind" style={{ "--kind": kind?.K_Color } as CSSProperties}>
        {kind?.K_Label ?? note.N_Kind}
      </span>
      <span data-part="note-body">{firstLine(note.N_Body)}</span>
      {note.N_Area && (
        <span data-part="note-area">
          <Icon name="filter_center_focus" size={18} label="Has an area" />
        </span>
      )}
    </>
  )
}

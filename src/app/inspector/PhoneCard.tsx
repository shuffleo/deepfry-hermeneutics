import { lazy, Suspense, useState } from "react"
import { unreachable } from "@/model/unreachable"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { Icon } from "../icons/Icon"
import { useInspector } from "./inspect"
import { ListDrawer } from "./ListDrawer"
import { NoteFace } from "./NoteItem"
import type { Panel } from "./panels"
import { useActiveNote } from "./playhead"
import { StatsCounts } from "./StatsCounts"

// DL3: Vaul and its Radix Dialog load only here, on phones, while delight.vaul is on.
const VaulSheet = lazy(() => import("../delight/VaulSheet"))

// L9: the note at the playhead or the top counts, with a grab handle and an "All" button that open the full list.
export function PhoneCard({ panel }: { panel: Panel }) {
  const vaul = useSetting("delight.vaul")
  const active = useActiveNote()
  const [open, setOpen] = useState(false)
  const show = () => setOpen(true)
  return (
    <div data-part="phone-card" data-panel={panel.value} data-note={(panel.value === "notes" && active) || undefined}>
      <button type="button" data-part="card-grip" aria-label="Open the full list" onClick={show}>
        <span aria-hidden />
      </button>
      <CardBody panel={panel} />
      <button type="button" data-kit="button" data-tone="secondary" data-part="card-all" onClick={show}>
        <Icon name="list" />
        {panel.all}
      </button>
      {vaul ? (
        <Suspense fallback={null}>
          <VaulSheet panel={panel} open={open} onOpenChange={setOpen} />
        </Suspense>
      ) : (
        <ListDrawer panel={panel} open={open} onOpenChange={setOpen} />
      )}
    </div>
  )
}

function CardBody({ panel }: { panel: Panel }) {
  switch (panel.value) {
    case "notes":
      return <NoteCard />
    case "stats":
      return <StatsCounts limit={2} />
    default:
      return unreachable(panel.value)
  }
}

function NoteCard() {
  const { manifest, timeline } = useEditor()
  const inspector = useInspector()
  const active = useActiveNote()
  const note = manifest.notes.find((n) => n.N_Id === active)
  if (!note) return <p data-part="empty">No note at the playhead yet.</p>
  const kind = manifest.noteKinds.find((k) => k.K_Id === note.N_Kind)
  return (
    <button type="button" data-part="card-note" onClick={() => inspector.tapNote(note)}>
      <NoteFace note={note} kind={kind} timeline={timeline} />
    </button>
  )
}

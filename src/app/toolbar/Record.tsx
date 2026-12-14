import { lazy, Suspense } from "react"
import { devFlag } from "@/dev/flag"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import type { ToolbarPart } from "./parts"

const RecordKey = lazy(() => import("@/dev/RecordKey"))

// DV5, default 7: Record at the start of the toolbar row, on desktops only (a fine pointer and the split
// arrangement). Its chunk loads only with ?devmode=true, where it shows with developer mode, or with record.public on.
function Record() {
  const { arrangement } = useEditor()
  const open = useSetting("record.public")
  if (arrangement.pointer !== "fine" || arrangement.layout !== "split") return null
  if (!open && !devFlag(location.search)) return null
  return (
    <Suspense fallback={null}>
      <RecordKey />
    </Suspense>
  )
}

export const part: ToolbarPart = { slot: "start", order: 10, Component: Record }

import { useId } from "react"
import { unreachable } from "@/model/unreachable"
import { NoiseChart } from "./NoiseChart"
import { NotesList } from "./NotesList"
import { ScrollList } from "./ScrollList"
import { StatsCounts } from "./StatsCounts"

export type Panel = { value: "notes" | "stats"; label: string; all: string }

export const PANELS: Panel[] = [
  { value: "notes", label: "Notes", all: "All notes" },
  { value: "stats", label: "Stats", all: "All stats" },
]

// A panel's full list: in place in the inspector on wider layouts, in a sheet on phones (L9).
export function PanelList({ panel }: { panel: Panel }) {
  switch (panel.value) {
    case "notes":
      return <NotesList />
    case "stats":
      return <StatsList />
    default:
      return unreachable(panel.value)
  }
}

function StatsList() {
  const counts = useId()
  const noise = useId()
  return (
    <ScrollList part="stats-list">
      <div data-part="list">
        <div data-part="stats-group">
          <h2 id={counts}>Counts</h2>
          <StatsCounts />
        </div>
        <div data-part="stats-group">
          <h2 id={noise}>Noise</h2>
          <NoiseChart />
        </div>
      </div>
    </ScrollList>
  )
}

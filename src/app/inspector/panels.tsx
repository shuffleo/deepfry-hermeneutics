export type Panel = { value: "notes" | "stats"; label: string; all: string }

export const PANELS: Panel[] = [
  { value: "notes", label: "Notes", all: "All notes" },
  { value: "stats", label: "Stats", all: "All stats" },
]

// A panel's full list: inline in the inspector on wider layouts, in the drawer on phones. Empty until notes and
// stats render.
export function List() {
  return (
    <div data-part="list">
      <p data-part="empty">Nothing here yet.</p>
    </div>
  )
}

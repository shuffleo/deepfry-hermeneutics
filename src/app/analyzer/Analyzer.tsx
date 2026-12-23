import { useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import { useSetting } from "@/settings/store"
import { AboutDialog } from "../aboutStore"
import { useEditor } from "../context"
import { AutomaticBbox } from "../bbox"
import { usesCompactAnalysis } from "../arrangement"
import { DevKeySlot } from "./DevKeySlot"
import { boxesIn, glide, type Boxes } from "./glide"
import { PanelCard } from "./Panel"
import { PanelSheet } from "./PanelSheet"
import { PlayerCard } from "./PlayerCard"
import { TopBar } from "./Toolbar"
import "./analyzer.css"

// L1: the split arrangement puts the player card beside the panel card; the sheet arrangement has the top bar over
// the stage and wheel, and the panel as a sheet. The player card keeps its place in the tree in both, so a change of
// arrangement keeps the stage's canvas.
export function Analyzer() {
  const { arrangement } = useEditor()
  const peek = useSetting("delight.vaulPeek")
  const share = useSetting("delight.vaulUp")
  const slide = useSetting("delight.vaulMs")
  const font = useSetting("look.font")
  const notes = useSetting("panel.notes")
  const [raised, setRaised] = useState(false)
  const [selectedPage, setPage] = useState<string>()
  const page = !selectedPage || (!notes && selectedPage === "Notes") ? (notes ? "Data" : "Tags") : selectedPage
  const root = useRef<HTMLDivElement>(null)
  const before = useRef<Boxes | null>(null)
  const sheet = arrangement.layout === "sheet"
  const up = sheet && raised
  // Closing the sheet or leaving Tags removes only this display-local
  // override. The user's BBOX button and keyboard shortcut remain independent.
  const automaticBbox = usesCompactAnalysis(arrangement) && page === "Tags" && (!sheet || up)
  const raise = (next: boolean) => {
    before.current = boxesIn(root.current)
    setRaised(next)
  }
  useLayoutEffect(() => {
    const from = before.current
    before.current = null
    if (from && root.current) glide(root.current, from, slide)
    // Only a move of the sheet glides; a change of arrangement or of the slide's time does not.
  }, [up])
  return (
    <AutomaticBbox value={automaticBbox}>
      <div
        ref={root}
        data-part="analyzer"
        data-sheet={sheet ? (up ? "up" : "peek") : undefined}
        data-font={font}
        style={{ "--sheet-peek": `${peek}px`, "--sheet-up": share / 100, "--sheet-ms": `${slide}ms` } as CSSProperties}
      >
        <h1 className="sr-only" translate="no">
          Deepfry Hermeneutics
        </h1>
        {sheet && <TopBar hidden={up} />}
        <main data-part="app">
          <PlayerCard tools={sheet && !up} />
          {!sheet && <PanelCard page={page} notes={notes} onPageChange={setPage} />}
        </main>
        {sheet ? <PanelSheet up={up} onUpChange={raise} page={page} notes={notes} onPageChange={setPage} /> : <DevKeySlot place="edge" />}
        <AboutDialog />
      </div>
    </AutomaticBbox>
  )
}

import { useState, type CSSProperties } from "react"
import { useSetting } from "@/settings/store"
import { AboutDialog } from "../aboutStore"
import { useEditor } from "../context"
import { DevKeySlot } from "./DevKeySlot"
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
  const font = useSetting("look.font")
  const [raised, setRaised] = useState(false)
  const sheet = arrangement.layout === "sheet"
  const up = sheet && raised
  return (
    <div
      data-part="analyzer"
      data-sheet={sheet ? (up ? "up" : "peek") : undefined}
      data-font={font}
      style={{ "--sheet-peek": `${peek}px`, "--sheet-up": share / 100 } as CSSProperties}
    >
      <h1 className="sr-only" translate="no">
        HK-Maxxing
      </h1>
      {sheet && <TopBar hidden={up} />}
      <main data-part="app">
        <PlayerCard />
        {!sheet && <PanelCard />}
      </main>
      {sheet ? <PanelSheet up={up} onUpChange={setRaised} /> : <DevKeySlot place="edge" />}
      <AboutDialog />
    </div>
  )
}

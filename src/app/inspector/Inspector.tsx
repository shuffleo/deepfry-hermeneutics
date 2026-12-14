import { useState } from "react"
import { Tabs } from "@/kit/ui/tabs"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { TabHighlight } from "../delight/TabHighlight"
import { PanelList, PANELS, type Panel } from "./panels"
import { PhoneCard } from "./PhoneCard"
import "./inspector.css"

// PN1: Notes and Stats as kit Tabs, at the bottom on phones and on top wider. Phones show the item at the playhead
// as a card and the full list in a sheet; wider layouts show the list in place (L9).
export function Inspector() {
  const { layout } = useEditor().arrangement
  const tabHighlight = useSetting("delight.tabHighlight")
  const [panel, setPanel] = useState<Panel["value"]>("notes")
  const [section, setSection] = useState<HTMLElement | null>(null)
  const items = PANELS.map((p) => ({
    value: p.value,
    label: p.label,
    body: layout === "phone" ? <PhoneCard panel={p} /> : <PanelList panel={p} />,
  }))
  return (
    <section ref={setSection} data-region="inspector" aria-label="Inspector" data-tab-highlight={tabHighlight ? "" : undefined}>
      <Tabs items={items} label="Inspector" value={panel} onValueChange={(v) => setPanel(v as Panel["value"])} />
      {tabHighlight && <TabHighlight within={section} index={PANELS.findIndex((p) => p.value === panel)} />}
    </section>
  )
}

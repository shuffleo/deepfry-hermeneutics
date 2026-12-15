import { useState, type CSSProperties } from "react"
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs"
import { readoutsOn, screenTabs, type ScreenTab } from "@/model/metrics"
import { unreachable } from "@/model/unreachable"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { TabHighlight } from "../delight/TabHighlight"
import { Counts } from "./Counts"
import { Logs } from "./Logs"
import { MetricChart } from "./MetricChart"
import { Readouts } from "./Readouts"

const LABEL: Record<ScreenTab, string> = { color: "Color", decay: "Decay", contrast: "Contrast", counts: "Counts", logs: "Logs" }

type Lined = "color" | "decay" | "contrast"

function linedOf(tab: ScreenTab): Lined | null {
  switch (tab) {
    case "color":
    case "decay":
    case "contrast":
      return tab
    case "counts":
    case "logs":
      return null
    default:
      return unreachable(tab)
  }
}

// PN2 to PN4, PN7, PN8: the dark screen: its tabs, with the model's tag at the right unless there are five, over a dotted rule, then the tab's
// readouts and chart, or the prompts. The chart shows where the arrangement has room for it (L11); in the sheet it is a
// mini chart in a display of its own beside the screen (Figma 20:94), which keeps the last lined tab's lines while a
// tab without lines is on the screen.
export function Screen() {
  const { arrangement, tag } = useEditor()
  const tabs = screenTabs(useSetting("panel.third"))
  const highlight = useSetting("delight.tabHighlight")
  const chartH = useSetting("chart.h")
  const [chosen, setChosen] = useState<ScreenTab>("color")
  const [lastLined, setLastLined] = useState<Lined>("color")
  const tab = tabs.includes(chosen) ? chosen : tabs[0]!
  const mini = arrangement.chart && arrangement.layout === "sheet"
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const choose = (next: ScreenTab) => {
    setChosen(next)
    const lined = linedOf(next)
    if (lined) setLastLined(lined)
  }
  return (
    <div
      data-part="screen"
      data-chart={arrangement.chart ? "" : undefined}
      data-mini={mini ? "" : undefined}
      ref={setRoot}
      style={{ "--chart-h": `${chartH}px` } as CSSProperties}
    >
      {/* The kit's display parts without its Display, whose figure would make the screen an illustration. */}
      <div data-kit="display">
        <div data-kit="display-bezel">
          <div data-kit="display-screen">
            <Tabs value={tab} onValueChange={(v: unknown) => choose(v as ScreenTab)}>
              <div data-part="screen-head">
                <TabsList data-part="screen-tabs" aria-label="Measures">
                  {tabs.map((t) => (
                    <TabsTab key={t} value={t} data-part="screen-tab">
                      {LABEL[t]}
                    </TabsTab>
                  ))}
                </TabsList>
                {/* Leo: five tabs take the tag's room. */}
                {tag && tabs.length < 5 && (
                  <span data-part="screen-tag" translate="no">
                    {tag}
                  </span>
                )}
              </div>
              {tabs.map((t) => (
                <TabsPanel key={t} value={t} data-part="screen-panel" data-tab={t}>
                  <TabBody tab={t} chart={arrangement.chart && !mini} />
                </TabsPanel>
              ))}
            </Tabs>
          </div>
        </div>
      </div>
      {mini && <MiniChart tab={linedOf(tab) ?? lastLined} />}
      {highlight && <TabHighlight within={root} index={tabs.indexOf(tab)} />}
    </div>
  )
}

function MiniChart({ tab }: { tab: Lined }) {
  const { manifest } = useEditor()
  return (
    <div data-kit="display" data-part="mini-chart" aria-hidden>
      <div data-kit="display-bezel">
        <div data-kit="display-screen">
          <MetricChart metrics={readoutsOn(manifest.metrics, tab)} decay={tab === "decay"} />
        </div>
      </div>
    </div>
  )
}

function TabBody({ tab, chart }: { tab: ScreenTab; chart: boolean }) {
  const { manifest } = useEditor()
  switch (tab) {
    case "color":
    case "decay":
    case "contrast": {
      const metrics = readoutsOn(manifest.metrics, tab)
      return (
        <>
          <Readouts metrics={metrics} />
          {chart && <MetricChart metrics={metrics} decay={tab === "decay"} />}
        </>
      )
    }
    case "counts":
      return <Counts />
    case "logs":
      return <Logs />
    default:
      return unreachable(tab)
  }
}

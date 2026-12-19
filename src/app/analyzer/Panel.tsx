import { useId, type ReactNode } from "react"
import { useEditor } from "../context"
import { usePlaying } from "../play"
import { Findings } from "./Findings"
import { Screen } from "./Screen"
import { ToolbarRow } from "./Toolbar"
import { ViewControls } from "./ViewControls"

type Heading = (props: { id?: string; children: ReactNode }) => ReactNode

const H2: Heading = ({ id, children }) => (
  <h2 id={id} data-part="panel-title">
    {children}
  </h2>
)

// PN1: the panel's header: the dot, DEEP-FRY and HERMENUTICS, and in the sheet arrangement the key that raises or
// closes it. A sheet passes its own title part as `Heading`. A div, since a header outside a section is a banner.
// Leo: the dot is spec-01's maker's plate power LED, lit while the stills play, however play was started.
export function PanelHeader({ id, middle, end, Heading = H2 }: { id?: string; middle?: ReactNode; end?: ReactNode; Heading?: Heading }) {
  const { player } = useEditor()
  const playing = usePlaying(player)
  return (
    <div data-part="panel-header">
      <span data-part="panel-dot" data-device-power data-on={playing || undefined} aria-hidden />
      <Heading id={id}>
        <span translate="no">DEEP-FRY</span> <span>HERMENUTICS</span>
      </Heading>
      {middle}
      {end}
    </div>
  )
}

// L4: the split arrangement's panel card: header, screen, findings and the toolbar row.
export function PanelCard() {
  const title = useId()
  return (
    <section data-part="panel-card" data-kit="card" aria-labelledby={title}>
      <ViewControls heading={<PanelHeader id={title} />} />
      <Screen />
      <Findings />
      <ToolbarRow />
    </section>
  )
}

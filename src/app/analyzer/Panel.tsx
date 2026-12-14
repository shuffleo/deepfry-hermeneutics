import { useId, type ReactNode } from "react"
import { Findings } from "./Findings"
import { Screen } from "./Screen"
import { ToolbarRow } from "./Toolbar"

type Heading = (props: { id?: string; children: ReactNode }) => ReactNode

const H2: Heading = ({ id, children }) => (
  <h2 id={id} data-part="panel-title">
    {children}
  </h2>
)

// PN1: the panel's header: the dot, AI-50 and HERMENEUTICS, and in the sheet arrangement the key that raises or
// closes it. A sheet passes its own title part as `Heading`. A div, since a header outside a section is a banner.
export function PanelHeader({ id, end, Heading = H2 }: { id?: string; end?: ReactNode; Heading?: Heading }) {
  return (
    <div data-part="panel-header">
      <span data-part="panel-dot" aria-hidden />
      <Heading id={id}>
        <span translate="no">AI-50</span> <span>Hermeneutics</span>
      </Heading>
      {end}
    </div>
  )
}

// L4: the split arrangement's panel card: header, screen, findings and the toolbar row.
export function PanelCard() {
  const title = useId()
  return (
    <section data-part="panel-card" data-kit="card" aria-labelledby={title}>
      <PanelHeader id={title} />
      <Screen />
      <Findings />
      <ToolbarRow />
    </section>
  )
}

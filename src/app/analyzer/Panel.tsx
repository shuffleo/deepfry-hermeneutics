import { useId, type ReactNode } from "react"
import { useAnnotate } from "../annotate"
import { useEditor } from "../context"
import { useBbox, useBboxEnabled } from "../bbox"
import { SlideSwitch } from "@/kit/ui/slide-switch"
import { TagAnalysis } from "./TagAnalysis"
import { usePlaying } from "../play"
import { Findings } from "./Findings"
import { Screen } from "./Screen"
import { ToolbarRow } from "./Toolbar"
import { ViewControls } from "./ViewControls"

type Heading = (props: { id?: string; children: ReactNode }) => ReactNode

export const analysisPages = (notes: boolean, bboxEnabled: boolean) => ["Data", ...(bboxEnabled ? ["Tags"] : []), ...(notes ? ["Notes"] : [])]

const H2: Heading = ({ id, children }) => (
  <h2 id={id} data-part="panel-title">
    {children}
  </h2>
)

// PN1: the panel's header: the dot, DEEPFRY and HERMENEUTICS, and in the sheet arrangement the key that raises or
// closes it. A sheet passes its own title part as `Heading`. A div, since a header outside a section is a banner.
// Leo: the dot is spec-01's maker's plate power LED, lit while the stills play, however play was started.
export function PanelHeader({ id, middle, end, Heading = H2 }: { id?: string; middle?: ReactNode; end?: ReactNode; Heading?: Heading }) {
  const { player } = useEditor()
  const playing = usePlaying(player)
  return (
    <div data-part="panel-header">
      <span data-part="panel-dot" data-device-power data-on={playing || undefined} aria-hidden />
      <Heading id={id}>
        <span translate="no">DEEPFRY</span> <span>HERMENEUTICS</span>
      </Heading>
      {middle}
      {end}
    </div>
  )
}

// L4: the split arrangement's panel card: header, screen, tags or notes, and toolbar.
export function PanelCard({ page, notes, onPageChange }: { page: string; notes: boolean; onPageChange: (page: string) => void }) {
  const title = useId()
  const { arrangement } = useEditor()
  const bboxOn = useBbox()
  const bboxEnabled = useBboxEnabled()
  const { editing } = useAnnotate()
  const mobile = arrangement.device !== "desktop"
  const tags = mobile ? page === "Tags" : bboxOn && !(notes && editing)
  return (
    <section data-part="panel-card" data-kit="card" aria-labelledby={title}>
      <ViewControls heading={<PanelHeader id={title} />} />
      {mobile && (
        <div data-part="panel-mobile-switch">
          <SlideSwitch label="Analysis section" options={analysisPages(notes, bboxEnabled)} value={page} onValueChange={onPageChange} />
        </div>
      )}
      <div data-part="regular-analysis" hidden={tags || (mobile && page !== "Data")}>
        <Screen />
      </div>
      {notes && (
        <div data-part="regular-analysis" hidden={tags || (mobile && page !== "Notes")}>
          <Findings />
        </div>
      )}
      {(tags || (!mobile && !notes)) && <TagAnalysis key={tags ? "analysis" : "figures"} figuresOnly={!tags} />}
      <ToolbarRow />
    </section>
  )
}

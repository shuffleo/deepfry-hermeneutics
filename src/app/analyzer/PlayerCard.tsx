import { Stage } from "../Stage"
import { Timeline } from "../timeline/Timeline"
import { MobileToolbar } from "./Toolbar"

// L4: the stage in its display over the wheel row. In the split arrangement it is a card whose width follows the
// stage; in the sheet arrangement the same parts sit on the page.
export function PlayerCard({ tools }: { tools?: boolean }) {
  return (
    <section data-part="player-card" data-kit="card" aria-label="Viewer">
      <Stage />
      <Timeline />
      {tools && <MobileToolbar />}
    </section>
  )
}

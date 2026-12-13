import { ListDrawer } from "./ListDrawer"
import type { Panel } from "./panels"

// L9: the item at the playhead, with the way into the full list.
export function PhoneCard({ panel }: { panel: Panel }) {
  return (
    <div data-part="phone-card">
      <p data-part="empty">Nothing here yet.</p>
      <ListDrawer panel={panel} />
    </div>
  )
}

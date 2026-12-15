import { Toolbar as SdkToolbar } from "@ui-sdk/react/toolbar"
import { inSlot } from "../parts"
import { DevKeySlot } from "./DevKeySlot"
import { barParts, TOOLBAR } from "../toolbar/parts"

// L7, PN12: the panel card's last row: Record and anything else at its start, and the LOUPE, BBOX and ABOUT toggle
// group at its end, one tab stop with the arrow keys between them.
export function ToolbarRow() {
  return (
    <div data-part="toolbar">
      <div data-group="start">
        {inSlot(TOOLBAR, "start").map(({ order, Component }) => (
          <Component key={order} />
        ))}
      </div>
      <SdkToolbar data-kit="toolbar" data-group="end" aria-label="View">
        {inSlot(TOOLBAR, "end").map(({ order, Component }) => (
          <Component key={order} />
        ))}
      </SdkToolbar>
    </div>
  )
}

// L8, L9: the sheet arrangement's top bar, with BBOX and LOUPE on the left and DEV and ABOUT on the right. It hides
// while the sheet is up.
export function TopBar({ hidden }: { hidden: boolean }) {
  return (
    <header data-region="top" hidden={hidden}>
      <SdkToolbar data-kit="toolbar" data-group="start" aria-label="View">
        {barParts("start").map(({ order, Component }) => (
          <Component key={order} />
        ))}
      </SdkToolbar>
      <SdkToolbar data-kit="toolbar" data-group="end" aria-label="Tools">
        <DevKeySlot place="bar" />
        {barParts("end").map(({ order, Component }) => (
          <Component key={order} />
        ))}
      </SdkToolbar>
    </header>
  )
}

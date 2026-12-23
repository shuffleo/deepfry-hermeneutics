import { Toolbar as SdkToolbar } from "@ui-sdk/react/toolbar"
import { inSlot } from "../parts"
import { DevKeySlot } from "./DevKeySlot"
import { barParts, TOOLBAR } from "../toolbar/parts"
import { ViewControls } from "./ViewControls"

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

export function TopBar({ hidden }: { hidden: boolean }) {
  return (
    <header data-region="top" hidden={hidden}>
      <ViewControls tools={<DevKeySlot place="bar" />} />
    </header>
  )
}

export function MobileToolbar() {
  return (
    <div data-part="mobile-tools">
      <div data-group="start">
        {barParts("start").map(({ order, Component }) => <Component key={order} />)}
      </div>
      <SdkToolbar data-kit="toolbar" data-group="end" aria-label="View">
        {barParts("end").map(({ order, Component }) => <Component key={order} />)}
      </SdkToolbar>
    </div>
  )
}

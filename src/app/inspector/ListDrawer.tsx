import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from "@ui-sdk/react/drawer"
import { Icon } from "../icons/Icon"
import { PanelList, type Panel } from "./panels"

// The kit's drawer on its pointer driver (ui-sdk's touch driver fails to open in Safari), holding a full list on
// phones while delight.vaul is off.
export function ListDrawer({ panel, open, onOpenChange }: { panel: Panel; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Drawer driver="pointer" open={open} onOpenChange={onOpenChange}>
      <DrawerBackdrop data-kit="backdrop" />
      <DrawerContent data-kit="drawer" data-part="list-drawer">
        <div data-kit="drawer-body">
          <span data-kit="drawer-grip" aria-hidden />
          <header data-kit="drawer-head">
            <DrawerTitle data-kit="dialog-title">{panel.label}</DrawerTitle>
            <DrawerClose data-kit="button" data-tone="secondary" data-size="icon" aria-label="Close">
              <Icon name="close" />
            </DrawerClose>
          </header>
          <div data-kit="drawer-content">
            <PanelList panel={panel} />
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}

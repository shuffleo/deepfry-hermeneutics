import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle, DrawerTrigger } from "@ui-sdk/react/drawer"
import { Icon } from "../icons/Icon"
import { List, type Panel } from "./panels"

// The kit's drawer, on its pointer driver: ui-sdk's touch driver fails to open in Safari.
export function ListDrawer({ panel }: { panel: Panel }) {
  return (
    <Drawer driver="pointer">
      <DrawerTrigger data-kit="button" data-tone="secondary">
        <Icon name="list" />
        {panel.all}
      </DrawerTrigger>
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
            <List />
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}

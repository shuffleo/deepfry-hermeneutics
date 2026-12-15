import { lazy, Suspense, useRef, type ReactNode } from "react"
import { Drawer, DrawerClose, DrawerContent, DrawerTitle } from "@ui-sdk/react/drawer"
import { useSetting } from "@/settings/store"
import { Icon } from "../icons/Icon"
import { Findings } from "./Findings"
import { PanelHeader } from "./Panel"
import { Screen } from "./Screen"

const VaulSheet = lazy(() => import("../delight/VaulSheet"))

export type SheetProps = { up: boolean; onUpChange: (up: boolean) => void; returnFocus: () => void }

// A swipe up this far on the peeking header raises the sheet.
const SWIPE_PX = 12

// L10, DL3: the panel as a sheet that peeks at the bottom with its header, and rises to delight.vaulUp of the height
// on a tap, a swipe up or its key, shrinking the stage above it. Up, it is Vaul's sheet, or with DL3 off the ui-sdk
// Drawer; down, the peek is plain page, so the page keeps Esc for the loupe and About.
export function PanelSheet({ up, onUpChange }: { up: boolean; onUpChange: (up: boolean) => void }) {
  const vaul = useSetting("delight.vaul")
  const raise = useRef<HTMLButtonElement>(null)
  const from = useRef<number | null>(null)
  const returnFocus = () => requestAnimationFrame(() => raise.current?.focus({ preventScroll: true }))
  return (
    <>
      <div
        data-part="sheet-peek"
        hidden={up}
        onClick={() => onUpChange(true)}
        onPointerDown={(e) => (from.current = e.clientY)}
        onPointerMove={(e) => {
          if (from.current !== null && from.current - e.clientY > SWIPE_PX) {
            from.current = null
            onUpChange(true)
          }
        }}
        onPointerUp={() => (from.current = null)}
        onPointerCancel={() => (from.current = null)}
      >
        <PanelHeader
          end={
            <button ref={raise} type="button" data-kit="button" data-shape="round" data-part="sheet-key" aria-label="Show the analysis" aria-expanded={false}>
              <Icon name="expand_less" />
            </button>
          }
        />
      </div>
      {vaul ? (
        <Suspense fallback={null}>
          <VaulSheet up={up} onUpChange={onUpChange} returnFocus={returnFocus} />
        </Suspense>
      ) : (
        <DrawerSheet up={up} onUpChange={onUpChange} returnFocus={returnFocus} />
      )}
    </>
  )
}

// What the raised sheet holds: the header with its Close key, the screen and the findings. The sheet has no chart
// unless panel.phoneChart adds it, and no toolbar row, since the top bar holds those keys.
export function SheetBody({ Title, close }: { Title: (props: { id?: string; children: ReactNode }) => ReactNode; close: ReactNode }) {
  return (
    <div data-part="sheet-body">
      <PanelHeader Heading={Title} end={close} />
      <Screen />
      <Findings />
    </div>
  )
}

function DrawerSheet({ up, onUpChange, returnFocus }: SheetProps) {
  const share = useSetting("delight.vaulUp")
  return (
    <Drawer
      open={up}
      onOpenChange={(next: boolean) => {
        onUpChange(next)
        if (!next) returnFocus()
      }}
      modal={false}
    >
      <DrawerContent data-part="panel-sheet" style={{ "--sheet-up": share / 100 } as React.CSSProperties}>
        <SheetBody
          Title={({ children }) => <DrawerTitle data-part="panel-title">{children}</DrawerTitle>}
          close={
            <DrawerClose data-kit="button" data-shape="round" data-part="sheet-key" aria-label="Close">
              <Icon name="close" />
            </DrawerClose>
          }
        />
      </DrawerContent>
    </Drawer>
  )
}

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import { createPortal } from "react-dom"
import { Drawer } from "vaul"
import { useSetting } from "@/settings/store"
import { Icon } from "../icons/Icon"
import { PanelList, type Panel } from "../inspector/panels"
import "./vaul-sheet.css"

// DL3: Vaul's sheet for a phone's full list, opening at its half point and dragging to full. It is not modal, so the
// stage stays live above it at the half point; at full a backdrop covers the rest and a tap on it closes the sheet.
// The sheet renders into the hardware root, which is the window's size, so it takes the kit's colors and fonts.
export default function VaulSheet({ panel, open, onOpenChange }: { panel: Panel; open: boolean; onOpenChange: (open: boolean) => void }) {
  const half = useSetting("delight.vaulHalf") / 100
  const full = useSetting("delight.vaulFull") / 100
  const [snap, setSnap] = useState<number | string | null>(half)
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const anchor = useRef<HTMLSpanElement>(null)
  const opener = useRef<HTMLElement | null>(null)

  useLayoutEffect(() => setRoot(anchor.current?.closest<HTMLElement>('[data-skin="hardware"]') ?? null), [])
  // Radix hands focus back to its Trigger on close, and the card opens the sheet without one, so the sheet remembers
  // what had focus as it opened.
  useLayoutEffect(() => {
    if (open) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }, [open])
  useEffect(() => {
    if (open) setSnap(half)
  }, [open, half])
  // Vaul 1.1.2 opens Radix's Dialog as modal whatever `modal` says, and lifts the page's pointer lock only when it
  // opens the sheet itself. The card opens it here, so this lifts the lock the way Vaul does, a frame after opening.
  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      document.body.style.pointerEvents = "auto"
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  return (
    <>
      <span hidden ref={anchor} />
      {/* Mounted while the sheet can open, so it fades from wherever it is when the sheet moves between points. */}
      {root &&
        createPortal(
          <div data-part="sheet-backdrop" data-shown={open && snap === full ? "" : undefined} aria-hidden onClick={() => onOpenChange(false)} />,
          root,
        )}
      {root && (
        <Drawer.Root
          open={open}
          onOpenChange={onOpenChange}
          snapPoints={[half, full]}
          activeSnapPoint={snap}
          setActiveSnapPoint={setSnap}
          modal={false}
          noBodyStyles
          container={root}
          // Radix hides the rest of the app from assistive tech while the sheet is open, so focus moves into it.
          autoFocus
        >
          <Drawer.Portal>
            <Drawer.Content
              data-part="vaul-sheet"
              aria-describedby={undefined}
              style={{ "--sheet-full": full } as CSSProperties}
              // Esc closes the sheet and stops there, so it doesn't also clear the inspection.
              onEscapeKeyDown={(e) => e.stopPropagation()}
              onCloseAutoFocus={(e) => {
                e.preventDefault()
                opener.current?.focus({ preventScroll: true })
              }}
            >
              <div data-part="sheet-body">
                <Drawer.Handle preventCycle />
                <header data-part="sheet-head">
                  <Drawer.Title data-kit="dialog-title">{panel.label}</Drawer.Title>
                  <Drawer.Close data-kit="button" data-tone="secondary" data-size="icon" aria-label="Close">
                    <Icon name="close" />
                  </Drawer.Close>
                </header>
                <div data-part="sheet-list">
                  <PanelList panel={panel} />
                </div>
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      )}
    </>
  )
}

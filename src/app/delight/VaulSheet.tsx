import { useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import { Drawer } from "vaul"
import { useSetting } from "@/settings/store"
import { SheetBody, type SheetProps } from "../analyzer/PanelSheet"
import { Icon } from "../icons/Icon"

// DL3: Vaul's sheet for the raised panel. It is not modal, so the stage stays live above it and the wheel in reach;
// patches/vaul@1.1.2.patch hands `modal` on to Radix, which Vaul 1.1.2 leaves out. A drag down, Esc or Close lowers
// it to the peek. It renders into the analyzer, so it takes the kit's skin and the panel's type.
export default function VaulSheet({ up, onUpChange, returnFocus }: SheetProps) {
  const share = useSetting("delight.vaulUp") / 100
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const anchor = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => setRoot(anchor.current?.closest<HTMLElement>('[data-part="analyzer"]') ?? null), [])
  return (
    <>
      <span hidden ref={anchor} />
      {root && (
        <Drawer.Root open={up} onOpenChange={onUpChange} modal={false} noBodyStyles container={root} autoFocus>
          <Drawer.Portal>
            <Drawer.Content
              data-part="panel-sheet"
              aria-describedby={undefined}
              style={{ "--sheet-up": share } as CSSProperties}
              onCloseAutoFocus={(e) => {
                e.preventDefault()
                returnFocus()
              }}
            >
              <SheetBody
                Title={({ children }) => <Drawer.Title data-part="panel-title">{children}</Drawer.Title>}
                close={
                  <Drawer.Close data-kit="button" data-shape="round" data-part="sheet-key" aria-label="Close">
                    <Icon name="close" />
                  </Drawer.Close>
                }
              />
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      )}
    </>
  )
}

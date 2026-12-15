import { useLayoutEffect, useRef, type ReactNode } from "react"
import { inSlot } from "../parts"
import { TRANSPORT, TRANSPORT_SLOTS, type TransportSlot } from "./parts"

// TR1: the LCD at the start and the toggles at the end. Center parts share one rocker cap; with none, as now that the
// page wheel's keys step and the analyzer has no play key, the centre stays empty. Children join the end slot.
export function Transport({ children }: { children?: ReactNode }) {
  return (
    <div data-part="transport" data-region="transport" role="group" aria-label="Transport">
      {TRANSPORT_SLOTS.map((slot) => (
        <div key={slot} data-slot={slot}>
          <SlotFrame slot={slot}>
            {inSlot(TRANSPORT, slot).map(({ order, Component }) => (
              <Component key={order} />
            ))}
            {slot === "end" && children}
          </SlotFrame>
        </div>
      ))}
    </div>
  )
}

function SlotFrame({ slot, children }: { slot: TransportSlot; children: ReactNode }) {
  return slot === "center" && inSlot(TRANSPORT, slot).length > 0 ? <Rocker label="Playback">{children}</Rocker> : children
}

// The kit's ButtonGroup markup, with zones that are whole parts: a zone can be a disabled Button or a Toggle.
function Rocker({ label, children }: { label: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  // The kit's tilt is worked out from the cap's width.
  useLayoutEffect(() => {
    const el = root.current!
    const measure = () => el.style.setProperty("--cap-w", `${el.offsetWidth}px`)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={root} data-kit="rocker" data-orientation="horizontal" data-tone="secondary" role="group" aria-label={label}>
      <div data-kit="rocker-cap">{children}</div>
    </div>
  )
}

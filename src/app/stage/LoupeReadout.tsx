import { useLayoutEffect, useRef, type CSSProperties } from "react"
import { useSetting } from "@/settings/store"
import "@/styles/loupe.css"
import { placeLoupe, useLoupeController, useLoupeState, useLoupeVisible, zoomText, type LoupeController } from "../loupe"
import type { Overlay } from "./overlays"

// LP6: the zoom, printed small in tabular figures on the bottom of the rim. The magnifier's name already says it, so this is
// hidden from screen readers.
function Readout({ controller, r }: { controller: LoupeController; r: number }) {
  const spot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const rimPx = useSetting("loupe.rimPx")
  const rimColor = useSetting("loupe.rimColor")

  useLayoutEffect(() => {
    const place = () => {
      const p = controller.presented()
      if (!p || !spot.current || !ring.current || !label.current) return
      placeLoupe(spot.current, ring.current, p, r, controller.view(), controller.cover)
      label.current.textContent = `${zoomText(p.zoom)}×`
    }
    place()
    return controller.onFrame(place)
  }, [controller, r])

  return (
    <div ref={spot} data-part="loupe-spot" aria-hidden="true">
      <div ref={ring} data-part="loupe-ring" style={{ width: `calc(${r * 200}% + ${2 * rimPx}px)`, "--loupe-rim": rimColor } as CSSProperties}>
        <span ref={label} data-part="loupe-readout" />
      </div>
    </div>
  )
}

function LoupeReadout() {
  const controller = useLoupeController()
  const visible = useLoupeVisible(controller)
  const r = useLoupeState(controller, (s) => (s.tag === "shown" ? s.area.r : null))
  const on = useSetting("loupe.readout")
  return on && visible ? <Readout controller={controller} r={r ?? controller.presented()?.r ?? 0} /> : null
}

export const part: Overlay = { slot: "image", order: 45, Component: LoupeReadout }

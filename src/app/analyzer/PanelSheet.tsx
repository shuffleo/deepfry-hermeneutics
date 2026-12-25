import { useId, useRef, type PointerEvent } from "react"
import { Button } from "@/kit/ui/button"
import { SlideSwitch } from "@/kit/ui/slide-switch"
import { useSetting } from "@/settings/store"
import { useBboxEnabled } from "../bbox"
import { Icon } from "../icons/Icon"
import { Findings } from "./Findings"
import { analysisPages, PanelHeader } from "./Panel"
import { Screen } from "./Screen"
import { TagAnalysis } from "./TagAnalysis"

// A press that moves further than this is a drag rather than a tap.
const SLOP_PX = 6
// With DL3 off, a swipe this far moves the sheet.
const SWIPE_PX = 12
// On release the sheet lands at the height nearer to where its speed would carry it in this long, so a flick goes
// the way it was thrown and a slow release stays nearer where it was let go.
const THROW_MS = 250
// Only the pointer's moves in its last this long count towards its speed.
const SPEED_MS = 100
type Drag = { id: number; y0: number; from: number; max: number; moving: boolean; trail: { y: number; t: number }[] }

// How far the sheet sits below its raised place, wherever its slide has got to.
const offset = (el: HTMLElement) => el.getBoundingClientRect().top - el.offsetParent!.getBoundingClientRect().top - el.offsetTop

// L8 to L10, DL3: the panel as one sheet, vaulUp of the height, that rests at two places: peeking with its header at
// the bottom, and up over the shrinking stage. A tap on the peek, a swipe or its key moves it, and Esc inside it
// lowers it; with DL3 on it follows the finger and lands where the release would carry it. It is never modal, so the
// stage stays live above it, and below its header it is inert while it peeks.
export function PanelSheet({ up, onUpChange, page, notes, onPageChange }: { up: boolean; onUpChange: (up: boolean) => void; page: string; notes: boolean; onPageChange: (page: string) => void }) {
  const follow = useSetting("delight.vaul")
  const bboxEnabled = useBboxEnabled()
  const peek = useSetting("delight.vaulPeek")
  const title = useId()
  const restId = useId()
  const sheet = useRef<HTMLElement>(null)
  const key = useRef<HTMLButtonElement>(null)
  const rest = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const dragged = useRef(false)

  const move = (next: boolean) => {
    // The rest of the sheet goes inert as it lowers, so focus there moves to the key first.
    if (!next && rest.current?.contains(document.activeElement)) key.current?.focus({ preventScroll: true })
    if (next !== up) onUpChange(next)
  }

  // Hands the sheet back to its CSS place, which it slides to from wherever the drag left it.
  const land = (next: boolean) => {
    const el = sheet.current
    if (el) {
      el.style.removeProperty("translate")
      el.style.removeProperty("transition")
      delete el.dataset.dragging
    }
    move(next)
  }

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    dragged.current = false
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return
    if ((e.target as Element).closest('[data-kit="slide-switch"]')) return
    // Up, a press on a list scrolls it rather than moving the sheet.
    if (up && (e.target as Element).closest('[data-kit="scroll-area-viewport"]')) return
    drag.current = { id: e.pointerId, y0: e.clientY, from: 0, max: e.currentTarget.offsetHeight - peek, moving: false, trail: [] }
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const dy = e.clientY - d.y0
    const el = e.currentTarget
    if (!follow) {
      if (Math.abs(dy) < SWIPE_PX) return
      drag.current = null
      dragged.current = true
      move(dy < 0)
      return
    }
    if (!d.moving) {
      if (Math.abs(dy) < SLOP_PX) return
      d.moving = true
      dragged.current = true
      d.from = offset(el)
      el.setPointerCapture(e.pointerId)
      el.dataset.dragging = ""
      el.style.transition = "none"
    }
    el.style.translate = `0 ${Math.min(d.max, Math.max(0, d.from + e.clientY - d.y0))}px`
    d.trail.push({ y: e.clientY, t: e.timeStamp })
    if (d.trail.length > 8) d.trail.shift()
  }

  const release = (e: PointerEvent<HTMLElement>, thrown: boolean) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    drag.current = null
    if (!d.moving) return
    const recent = d.trail.filter((p) => e.timeStamp - p.t <= SPEED_MS)
    const first = recent[0]
    const last = recent.at(-1)
    const speed = thrown && first && last && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0
    land(offset(e.currentTarget) + speed * THROW_MS < d.max / 2)
  }

  return (
    <section
      ref={sheet}
      data-part="panel-sheet"
      data-snap={up ? "up" : "peek"}
      aria-labelledby={title}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => release(e, true)}
      onPointerCancel={(e) => release(e, false)}
      onClickCapture={(e) => {
        if (!dragged.current) return
        dragged.current = false
        e.stopPropagation()
        e.preventDefault()
      }}
      onClick={() => move(true)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && up) move(false)
      }}
    >
      <div data-part="sheet-body">
        <PanelHeader
          id={title}
          middle={up && (
            <div data-part="sheet-switch">
              <SlideSwitch label="Analysis section" options={analysisPages(notes, bboxEnabled)} value={page} onValueChange={onPageChange} />
            </div>
          )}
          end={
            <Button
              ref={key}
              type="button"
              round
              data-part="sheet-key"
              aria-label={up ? "Close" : "Show the analysis"}
              aria-expanded={up}
              aria-controls={restId}
              onClick={(e) => {
                e.stopPropagation()
                move(!up)
              }}
            >
              <Icon name={up ? "close" : "expand_less"} />
            </Button>
          }
        />
        <div ref={rest} id={restId} data-part="sheet-rest" inert={!up}>
          <div data-part="sheet-page" hidden={page !== "Data"}>
            <Screen />
          </div>
          <div data-part="sheet-page" hidden={page !== "Tags"}>
            {up && page === "Tags" && <TagAnalysis />}
          </div>
          {notes && (
            <div data-part="sheet-page" hidden={page !== "Notes"}>
              <Findings />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

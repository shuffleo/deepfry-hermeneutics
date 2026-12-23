import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from "react"
import { stageInput } from "@/engine/engine"
import { stageToFrame } from "@/model/geometry"
import {
  CLICK_SLOP_PX,
  RADIUS_KEY_STEP,
  WHEEL_PX_PER_DOUBLING,
  ZOOM_KEY_FACTOR,
} from "@/model/loupe"
import { useSetting } from "@/settings/store"
import "@/styles/loupe.css"
import { useEditor } from "../context"
import { useInspector } from "../analyzer/inspect"
import {
  followInspector,
  loupeName,
  placeLoupe,
  pressLoupeKey,
  useLoupeController,
  useLoupeState,
  type LoupeController,
} from "../loupe"
import type { Overlay } from "./overlays"

const ARROWS: Record<string, [-1 | 0 | 1, -1 | 0 | 1]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

// Where a pointer stands on the image, in frame units.
const framePoint = (e: { clientX: number; clientY: number }, rect: DOMRect) => ({
  x: (e.clientX - rect.left) / rect.width,
  y: (e.clientY - rect.top) / rect.height,
})

const nativePoint = (event: { clientX: number; clientY: number }, rect: DOMRect, controller: LoupeController) =>
  stageToFrame(framePoint(event, rect), { x: 0, y: 0, w: 1, h: 1 }, controller.view(), controller.cover)

const finePointer = (e: PointerEvent) => e.pointerType !== "touch"

// LP13: while the loupe is dragged, the document turns off text selection and everything outside the stage is inert.
function lockOutsideStage(from: Element): () => void {
  const locked: HTMLElement[] = []
  const top = document.documentElement
  for (let el = from.closest('[data-region="stage"]') ?? from; el.parentElement && el.parentElement !== top; el = el.parentElement) {
    for (const sibling of el.parentElement.children) {
      if (sibling === el || !(sibling instanceof HTMLElement) || sibling.inert) continue
      sibling.inert = true
      locked.push(sibling)
    }
  }
  const root = top.style
  const before = { userSelect: root.userSelect, webkitUserSelect: root.webkitUserSelect }
  root.userSelect = "none"
  root.webkitUserSelect = "none"
  getSelection()?.removeAllRanges()
  return () => {
    for (const el of locked) el.inert = false
    Object.assign(root, before)
  }
}

// The image under the loupe takes clicks (LP1) and feeds the hover cue the pointer (HV1), on fine pointers only.
function Surface({ controller }: { controller: LoupeController }) {
  const { player } = useEditor()
  const press = useRef<{ id: number; x: number; y: number } | null>(null)

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !finePointer(e)) return
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!finePointer(e)) return
    stageInput(player, { pointer: framePoint(e, e.currentTarget.getBoundingClientRect()) })
    const p = press.current
    if (p && p.id === e.pointerId && Math.hypot(e.clientX - p.x, e.clientY - p.y) >= CLICK_SLOP_PX) press.current = null
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current
    press.current = null
    if (!p || p.id !== e.pointerId || Math.hypot(e.clientX - p.x, e.clientY - p.y) >= CLICK_SLOP_PX) return
    if (controller.state().tag === "hidden") pressLoupeKey(controller)
    controller.send({ type: "SHOW_AT", ...nativePoint(e, e.currentTarget.getBoundingClientRect(), controller) })
  }
  const onPointerLeave = () => {
    press.current = null
    stageInput(player, { pointer: null })
  }
  useEffect(() => () => stageInput(player, { pointer: null }), [player])

  return (
    <div
      data-part="loupe-surface"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerLeave}
      onPointerLeave={onPointerLeave}
    />
  )
}

// LP9: one focusable element over the lens, named by where it stands. The lens itself is drawn by the stage. Its
// name follows the loupe outside React, so a drag renders nothing per move.
function Magnifier({ controller, draggable }: { controller: LoupeController; draggable: boolean }) {
  const inspector = useInspector()
  const spot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; dx: number; dy: number; rect: DOMRect; release: () => void } | null>(null)
  const press = useRef<{ id: number; x: number; y: number; far: boolean } | null>(null)
  const rimPx = useSetting("loupe.rimPx")
  const r = useLoupeState(controller, (s) => (s.tag === "shown" ? s.area.r : 0))
  const dragging = useLoupeState(controller, (s) => s.tag === "shown" && s.dragging)
  const now = controller.state()

  useLayoutEffect(() => {
    const place = () => {
      const p = controller.presented()
      if (p && spot.current && ring.current) placeLoupe(spot.current, ring.current, p, r, controller.view(), controller.cover)
    }
    place()
    return controller.onFrame(place)
  }, [controller, r])

  useLayoutEffect(() => {
    const node = ring.current!
    controller.refs.loupe = node
    if (controller.takeFocus()) node.focus()
    const onWheel = (e: WheelEvent) => {
      const s = controller.state()
      if (s.tag !== "shown") return
      e.preventDefault()
      const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 400 : 1
      const by = (delta: number) => Math.pow(2, (-delta * unit) / WHEEL_PX_PER_DOUBLING)
      // Some browsers turn a Shift+wheel into a sideways scroll. A trackpad pinch arrives as Control+wheel and zooms.
      if (e.altKey) controller.send({ type: "EXP", exp: s.exp * by(e.deltaY || e.deltaX) })
      else if (e.shiftKey) controller.send({ type: "RESIZE", r: s.area.r * by(e.deltaY || e.deltaX) })
      else controller.send({ type: "ZOOM", zoom: s.area.zoom * by(e.deltaY) })
    }
    node.addEventListener("wheel", onWheel, { passive: false })
    const offName = controller.subscribe(() => {
      const s = controller.state()
      if (s.tag === "shown") node.setAttribute("aria-label", loupeName(s))
    })
    return () => {
      offName()
      node.removeEventListener("wheel", onWheel)
      drag.current?.release()
      drag.current = null
      if (controller.refs.loupe === node) controller.refs.loupe = null
    }
  }, [controller])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const s = controller.state()
    if (s.tag !== "shown") return
    const arrow = ARROWS[e.key]
    if (arrow) controller.send({ type: "STEP", dx: arrow[0], dy: arrow[1], shift: e.shiftKey })
    else if (e.key === "+" || e.key === "=") controller.send({ type: "ZOOM", zoom: s.area.zoom * ZOOM_KEY_FACTOR })
    else if (e.key === "-" || e.key === "_") controller.send({ type: "ZOOM", zoom: s.area.zoom / ZOOM_KEY_FACTOR })
    else if (e.key === "]") controller.send({ type: "RESIZE", r: s.area.r + RADIUS_KEY_STEP })
    else if (e.key === "[") controller.send({ type: "RESIZE", r: s.area.r - RADIUS_KEY_STEP })
    else if (e.key === "Escape") {
      controller.send({ type: "ESC" })
      inspector.escape()
      controller.refs.key?.focus()
    } else return
    // Handled here, so the page's shortcuts, like the frame-step arrows, never see it.
    e.preventDefault()
  }

  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (press.current?.id === e.pointerId) press.current = null
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    d.release()
    controller.send({ type: "DRAG_END" })
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // LP7: a second pointer during a drag is ignored.
    if (e.button !== 0 || press.current) return
    const s = controller.state()
    if (s.tag !== "shown") return
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }
    if (!draggable || !finePointer(e)) return
    const rect = e.currentTarget.closest('[data-layer="image"]')!.getBoundingClientRect()
    const p = nativePoint(e, rect, controller)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, dx: s.area.x - p.x, dy: s.area.y - p.y, rect, release: lockOutsideStage(e.currentTarget) }
    controller.send({ type: "DRAG_START" })
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const at = press.current
    if (!at || at.id !== e.pointerId) return
    at.far ||= Math.hypot(e.clientX - at.x, e.clientY - at.y) >= CLICK_SLOP_PX
    const d = drag.current
    // Under the click slop the loupe holds still, so a click never nudges it before dismissing it.
    if (!d || !at.far) return
    const p = nativePoint(e, d.rect, controller)
    controller.send({ type: "DRAG_MOVE", x: p.x + d.dx, y: p.y + d.dy })
  }
  // LP14: a click on the loupe dismisses it, ending a finding's inspection too, and the LOUPE toggle turns off.
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current
    end(e)
    if (!p || p.id !== e.pointerId || p.far || Math.hypot(e.clientX - p.x, e.clientY - p.y) >= CLICK_SLOP_PX) return
    if (!draggable && !finePointer(e)) return
    pressLoupeKey(controller)
    inspector.escape()
    controller.send({ type: "HIDE" })
  }

  return (
    <div ref={spot} data-part="loupe-spot">
      <div
        ref={ring}
        data-part="loupe"
        role="application"
        aria-roledescription="magnifier"
        aria-label={now.tag === "shown" ? loupeName(now) : undefined}
        tabIndex={0}
        data-dragging={dragging ? "" : undefined}
        data-draggable={draggable ? "" : undefined}
        style={{ width: `calc(${r * 200}% + ${2 * rimPx}px)` }}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={end}
        onLostPointerCapture={end}
      />
    </div>
  )
}

function Loupe() {
  const { arrangement } = useEditor()
  const controller = useLoupeController()
  const inspector = useInspector()
  const shown = useLoupeState(controller, (s) => s.tag === "shown")
  const fine = arrangement.pointer === "fine" && arrangement.layout === "split"
  useEffect(() => {
    if (fine) return followInspector(controller, inspector)
    if (controller.state().tag === "shown") controller.send({ type: "HIDE" })
  }, [controller, inspector, fine])
  return (
    <>
      {fine && <Surface controller={controller} />}
      {fine && shown && <Magnifier controller={controller} draggable />}
    </>
  )
}

export const part: Overlay = { slot: "image", order: 40, Component: Loupe }

import { useEffect, useRef } from "react"
import { atAxis, axisAtX, wheelFrames, type Scrub } from "@/engine/scrub"
import { rounds, type Timeline } from "@/model/timeline"
import { settingsStore, type SettingsStore } from "@/settings/store"
import { useEditor } from "../context"
import { Tiles } from "./Tiles"

// TL1, TL3: on a fine pointer the Slider's track is the filmstrip, every frame's tile stretched across it.
export function Strip({ scrub }: { scrub: Scrub }) {
  const { timeline } = useEditor()
  const tiles = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = tiles.current?.closest<HTMLElement>('[data-part="strip"]')
    const track = strip?.querySelector<HTMLElement>('[data-part="strip-track"]')
    if (!strip || !track) return
    return bindStrip(strip, track, scrub, timeline, settingsStore())
  }, [scrub, timeline])
  return <Tiles ref={tiles} />
}

const HOVER = "(hover: hover) and (pointer: fine)"
// Movement under this after a press is still a click, so a click never nudges the playhead off its frame.
const DRAG_PX = 3

// TL3, TL8, TL10: a hovering mouse skims, a press commits, a drag scrubs live, and the wheel or trackpad steps frames.
// The Slider captures the pointer on the strip for a press, so moves and the release outside it still land here.
function bindStrip(strip: HTMLElement, track: HTMLElement, scrub: Scrub, tl: Timeline, settings: SettingsStore): () => void {
  const hover = matchMedia(HOVER)
  const at = (x: number) => atAxis(tl, axisAtX(x, track.getBoundingClientRect(), rounds(tl)))
  let press: { id: number; x: number; dragging: boolean } | null = null

  const onMove = (e: PointerEvent) => {
    if (press) {
      if (e.pointerId !== press.id) return
      if (!press.dragging && Math.abs(e.clientX - press.x) < DRAG_PX) return
      press.dragging = true
      scrub.drag(at(e.clientX))
    } else if (e.pointerType === "mouse" && hover.matches) scrub.hover(at(e.clientX))
  }
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || press) return
    press = { id: e.pointerId, x: e.clientX, dragging: false }
    scrub.press(at(e.clientX))
  }
  const onUp = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return
    press = null
    scrub.release()
  }
  const onLeave = (e: PointerEvent) => {
    if (!press && e.pointerType === "mouse") scrub.leave()
  }
  const onWheel = (e: WheelEvent) => {
    // A trackpad pinch arrives as a wheel with Control held: that is the browser's zoom, not a scrub.
    if (e.ctrlKey) return
    e.preventDefault()
    const frames = wheelFrames(e, settings.get()["scrub.wheelPxPerFrame"], strip.clientWidth)
    if (frames !== 0) scrub.wheel(frames)
  }

  strip.addEventListener("pointermove", onMove)
  strip.addEventListener("pointerdown", onDown)
  strip.addEventListener("pointerup", onUp)
  strip.addEventListener("pointercancel", onUp)
  strip.addEventListener("lostpointercapture", onUp)
  strip.addEventListener("pointerleave", onLeave)
  strip.addEventListener("wheel", onWheel, { passive: false })
  return () => {
    strip.removeEventListener("pointermove", onMove)
    strip.removeEventListener("pointerdown", onDown)
    strip.removeEventListener("pointerup", onUp)
    strip.removeEventListener("pointercancel", onUp)
    strip.removeEventListener("lostpointercapture", onUp)
    strip.removeEventListener("pointerleave", onLeave)
    strip.removeEventListener("wheel", onWheel)
  }
}

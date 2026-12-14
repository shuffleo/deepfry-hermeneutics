import { useLayoutEffect, useState, type RefObject } from "react"
import { flushSync } from "react-dom"
import type { Settings } from "@/settings/registry"
import { useSettings } from "@/settings/store"
import { useMedia } from "./useMedia"

export type LayoutClass = "phone" | "tablet" | "desktop" | "short"
export type Pointer = "fine" | "coarse"
export type TimelineMode = "strip" | "reel" | "pagewheel"
type Size = { width: number; height: number }

// L1: phone when narrower than the width breakpoint, short when lower than the height breakpoint, otherwise by pointer.
export function layoutClass(app: Size, pointer: Pointer, s: Pick<Settings, "layout.phoneMaxW" | "layout.shortMaxH">): LayoutClass {
  if (app.width < s["layout.phoneMaxW"]) return "phone"
  if (app.height < s["layout.shortMaxH"]) return "short"
  return pointer === "fine" ? "desktop" : "tablet"
}

// TL1: phones always get the reel; elsewhere auto follows the pointer. TL17: the page wheel takes the place of either.
export function timelineMode(layout: LayoutClass, pointer: Pointer, mode: Settings["timeline.mode"], kind: Settings["timeline.kind"]): TimelineMode {
  if (kind === "pagewheel") return "pagewheel"
  if (layout === "phone") return "reel"
  if (mode === "auto") return pointer === "fine" ? "strip" : "reel"
  return mode
}

export type Arrangement = { layout: LayoutClass; pointer: Pointer; timeline: TimelineMode }

export function useLayoutClass(root: RefObject<HTMLElement | null>): Arrangement {
  const s = useSettings()
  const pointer: Pointer = useMedia("(pointer: fine)") ? "fine" : "coarse"
  const app = useContentBox(root)
  const layout = layoutClass(app, pointer, s)
  return { layout, pointer, timeline: timelineMode(layout, pointer, s["timeline.mode"], s["timeline.kind"]) }
}

// The app root's content box, so safe-area padding and the side pane narrow the app. A resize re-renders before
// paint, so no frame ever shows one layout's CSS at another layout's size.
function useContentBox(root: RefObject<HTMLElement | null>): Size {
  const [size, setSize] = useState<Size>(() => ({ width: innerWidth, height: innerHeight }))
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      const box = entry!.contentBoxSize[0]!
      const next = { width: box.inlineSize, height: box.blockSize }
      flushSync(() => setSize((prev) => (prev.width === next.width && prev.height === next.height ? prev : next)))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [root])
  return size
}

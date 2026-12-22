import { useLayoutEffect, useMemo, useState, type RefObject } from "react"
import { flushSync } from "react-dom"
import type { Settings } from "@/settings/registry"
import { useSettings } from "@/settings/store"
import { useMedia } from "./useMedia"

export type Layout = "split" | "sheet"
export type Device = "phone" | "tablet" | "desktop"
export type Pointer = "fine" | "coarse"
export type Size = { width: number; height: number }

// The pointer and the screen's shortest side say which device this is; the app's box says how the cards sit.
export type Arrangement = { layout: Layout; device: Device; pointer: Pointer; chart: boolean }

// The compact Tags experience also applies to narrow windows using the sheet.
export const usesCompactAnalysis = (arrangement: Arrangement) => arrangement.device !== "desktop" || arrangement.layout === "sheet"

type ArrangementSettings = Pick<Settings, "layout.splitMinW" | "layout.splitMinAspect" | "layout.chartMinH" | "panel.phoneChart">

// L2: a fine pointer is a desktop; a coarse one is a tablet when the screen's shortest side is 600 px or more.
export function deviceOf(pointer: Pointer, shortestSide: number): Device {
  if (pointer === "fine") return "desktop"
  return shortestSide >= 600 ? "tablet" : "phone"
}

// L1: the two cards side by side once the app is wide enough and not too tall for its width, else the stage with
// the panel as a sheet. L11: the chart shows in the split arrangement once the app is tall enough and in the sheet
// with panel.phoneChart.
export function arrangementOf(app: Size, pointer: Pointer, shortestSide: number, s: ArrangementSettings): Arrangement {
  const split = app.width >= s["layout.splitMinW"] && app.width >= s["layout.splitMinAspect"] * app.height
  const layout: Layout = split ? "split" : "sheet"
  const chart = split ? app.height >= s["layout.chartMinH"] : s["panel.phoneChart"]
  return { layout, device: deviceOf(pointer, shortestSide), pointer, chart }
}

export function useArrangement(root: RefObject<HTMLElement | null>): Arrangement {
  const s = useSettings()
  const pointer: Pointer = useMedia("(pointer: fine)") ? "fine" : "coarse"
  const app = useContentBox(root)
  const shortest = Math.min(screen.width, screen.height)
  const { layout, device, chart } = arrangementOf(app, pointer, shortest, s)
  return useMemo(() => ({ layout, device, pointer, chart }), [layout, device, pointer, chart])
}

// The app root's content box, so safe-area padding narrows the app. A resize re-renders before paint, so no frame
// ever shows one arrangement's CSS at another's size.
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

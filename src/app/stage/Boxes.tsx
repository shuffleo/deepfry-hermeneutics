import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react"
import { FIT, frameToStage, type Rect } from "@/model/geometry"
import { boxesAt } from "@/model/stats"
import { round, type Box } from "@/model/types"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { useInspect } from "../inspector/inspect"
import { useOnFrame } from "../inspector/playhead"
import type { Overlay } from "./overlays"
import "./boxes.css"

const NONE: Rect = { x: 0, y: 0, w: 0, h: 0 }
// The chip's height in boxes.css, so a chip on a box at the bottom edge stays on the image.
const CHIP_H = 18

// Black or white, whichever reads better on a #rrggbb chip.
function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.179 ? "#000" : "#fff"
}

// Where the frame is drawn, in the layer's own pixels: the canvas's box.
function useFrameRect(layer: RefObject<HTMLDivElement | null>) {
  const [frame, setFrame] = useState(NONE)
  useLayoutEffect(() => {
    const el = layer.current
    const canvas = el?.closest('[data-kit="display"]')?.querySelector("canvas")
    if (!el || !canvas) return
    const measure = () => {
      const s = el.getBoundingClientRect()
      const c = canvas.getBoundingClientRect()
      setFrame({ x: c.left - s.left, y: c.top - s.top, w: c.width, h: c.height })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [layer])
  return frame
}

const toStage = (b: Box, frame: Rect) => {
  const a = frameToStage({ x: b.x, y: b.y }, frame, FIT)
  const z = frameToStage({ x: b.x + b.w, y: b.y + b.h }, frame, FIT)
  return { x: a.x, y: a.y, w: z.x - a.x, h: z.y - a.y }
}

// ST7, ST8: the inspected label's boxes on the frame the playhead rests on, in its color; none between frames.
function Boxes() {
  const { manifest } = useEditor()
  const inspect = useInspect()
  const onFrame = useOnFrame()
  const strokePx = useSetting("overlay.strokePx")
  const fill = useSetting("overlay.fill")
  const chips = useSetting("overlay.chips")
  const layer = useRef<HTMLDivElement>(null)
  const frame = useFrameRect(layer)

  const label = inspect.tag === "stat" ? manifest.statLabels.find((l) => l.L_Id === inspect.label) : undefined
  const boxes = label && onFrame > 0 ? boxesAt(manifest.stats, label.L_Id, round(onFrame), 0, manifest.run.D_BoxThr).map((b) => toStage(b, frame)) : []
  const status = label && onFrame > 0 ? `${label.L_Name}: ${boxes.length || "none"} marked on frame ${onFrame}.` : ""

  return (
    <div ref={layer} data-part="box-layer">
      {label && boxes.length > 0 && (
        <div data-part="boxes" aria-hidden style={{ "--box": label.L_Color, "--box-ink": inkOn(label.L_Color) } as CSSProperties}>
          <svg>
            {boxes.map((b, i) => (
              <rect key={i} data-part="box" x={b.x} y={b.y} width={b.w} height={b.h} strokeWidth={strokePx} fillOpacity={fill / 100} />
            ))}
          </svg>
          {chips &&
            boxes.map((b, i) => (
              <span
                key={i}
                data-part="chip"
                style={{
                  left: Math.min(Math.max(b.x, frame.x), frame.x + frame.w),
                  top: Math.min(Math.max(b.y, frame.y), frame.y + frame.h - CHIP_H),
                  maxWidth: Math.max(0, frame.x + frame.w - Math.max(b.x, frame.x)),
                }}
              >
                {label.L_Name}
              </span>
            ))}
        </div>
      )}
      <span role="status" className="sr-only">
        {status}
      </span>
    </div>
  )
}

export const part: Overlay = { slot: "image", order: 10, Component: Boxes }

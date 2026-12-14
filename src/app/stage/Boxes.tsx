import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react"
import { frameToStage, type Rect, type View2D } from "@/model/geometry"
import { bboxesOn, bboxStatus } from "@/model/stats"
import { round, type Box } from "@/model/types"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { useOnFrame } from "../analyzer/playhead"
import { useBbox } from "../bbox"
import { useStageView } from "../StageGestures"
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

const toStage = (b: Box, frame: Rect, view: View2D) => {
  const a = frameToStage({ x: b.x, y: b.y }, frame, view)
  const z = frameToStage({ x: b.x + b.w, y: b.y + b.h }, frame, view)
  return { x: a.x, y: a.y, w: z.x - a.x, h: z.y - a.y }
}

// ST1 to ST4, ST6: with BBOX on, every box of the labels bbox.show picks over the confidence floor, on the frame the
// playhead rests on, each in its label's color with a chip naming it. Boxes belong to frames, so none show between
// them. The layer is decorative; a polite status line says what it shows.
function Boxes() {
  const { manifest } = useEditor()
  const on = useBbox()
  const show = useSetting("bbox.show")
  const minConf = useSetting("bbox.minConf")
  const strokePx = useSetting("overlay.strokePx")
  const fill = useSetting("overlay.fill")
  const chips = useSetting("overlay.chips")
  const onFrame = useOnFrame()
  const layer = useRef<HTMLDivElement>(null)
  const frame = useFrameRect(layer)
  // ZM1: the boxes stay on their spots while the media zooms.
  const view = useStageView()

  const drawn = on && onFrame > 0 ? bboxesOn(manifest.statLabels, manifest.stats, round(onFrame), show, minConf) : []
  const status = on && onFrame > 0 ? bboxStatus(drawn, round(onFrame)) : ""

  return (
    <div ref={layer} data-part="box-layer">
      {drawn.length > 0 && (
        <div data-part="boxes" aria-hidden>
          <svg>
            {drawn.map(({ label, box }, i) => {
              const b = toStage(box, frame, view)
              return (
                <rect
                  key={i}
                  data-part="box"
                  data-label={label.L_Id}
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  style={{ "--box": label.L_Color } as CSSProperties}
                  strokeWidth={strokePx}
                  fillOpacity={fill / 100}
                />
              )
            })}
          </svg>
          {chips &&
            drawn.map(({ label, box }, i) => {
              const b = toStage(box, frame, view)
              // A box the zoom has panned off the stage takes its chip with it.
              if (b.x + b.w < frame.x || b.x > frame.x + frame.w || b.y + b.h < frame.y || b.y > frame.y + frame.h) return null
              return (
                <span
                  key={i}
                  data-part="chip"
                  style={
                    {
                      "--box": label.L_Color,
                      "--box-ink": inkOn(label.L_Color),
                      left: Math.min(Math.max(b.x, frame.x), frame.x + frame.w),
                      top: Math.min(Math.max(b.y, frame.y), frame.y + frame.h - CHIP_H),
                      maxWidth: Math.max(0, frame.x + frame.w - Math.max(b.x, frame.x)),
                    } as CSSProperties
                  }
                >
                  {label.L_Name}
                </span>
              )
            })}
        </div>
      )}
      <span role="status" className="sr-only">
        {status}
      </span>
    </div>
  )
}

export const part: Overlay = { slot: "image", order: 10, Component: Boxes }

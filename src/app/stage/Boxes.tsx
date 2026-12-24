import { isReviewedTag } from "@/model/labels"
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react"
import { pickBox, type BoxTarget } from "@/model/boxPick"
import { frameToStage, stageCover, type Point, type Rect, type View2D } from "@/model/geometry"
import { bboxesOn, bboxStatus } from "@/model/stats"
import { round, type Box, type ViewKey } from "@/model/types"
import { useSetting } from "@/settings/store"
import { useLabels } from "../annotate"
import { useEditor } from "../context"
import { LabelName } from "../LabelName"
import { useBoxedRound } from "../analyzer/playhead"
import { useBboxVisible } from "../bbox"
import { useTagInteraction, tagKey } from "../tagInteraction"
import { lensAt, useLoupeController } from "../loupe"
import { stageViewOf, useStageView } from "../StageGestures"
import type { Overlay } from "./overlays"
import "./boxes.css"

const NONE: Rect = { x: 0, y: 0, w: 0, h: 0 }
// The chip's height in boxes.css, so a chip on a box at the bottom edge stays on the image.
const CHIP_H = 18
// How near an outline a pointer counts as on it: a mouse is precise, a finger is not.
const EDGE_PX = { fine: 6, touch: 12 }
// A touch that moves or lasts longer than this is a gesture of the stage's, not a tap on a box.
const TAP_SLOP_PX = 10
const TAP_MS = 500

// Black or white, whichever reads better on a #rrggbb chip.
function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.179 ? "#000" : "#fff"
}

// Measure the canvas in the layer's own pixels. Stage replaces the canvas on each view change.
function useFrameRect(layer: RefObject<HTMLDivElement | null>, viewKey: ViewKey) {
  const [frame, setFrame] = useState(NONE)
  useLayoutEffect(() => {
    const el = layer.current
    const canvas = el?.closest('[data-kit="display"]')?.querySelector("[data-part=stage-canvas]")
    if (!el || !canvas) return
    const measure = () => {
      const s = el.getBoundingClientRect()
      const c = canvas.getBoundingClientRect()
      // The stage takes its new size at once and glides there on a transform (L9), which scales the layer and the
      // canvas alike while the resize is observed; dividing it out keeps the frame in the layer's own pixels.
      const laid = parseFloat(getComputedStyle(el).width)
      const k = s.width > 0 && laid > 0 ? s.width / laid : 1
      setFrame({ x: (c.left - s.left) / k, y: (c.top - s.top) / k, w: c.width / k, h: c.height / k })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [layer, viewKey])
  return frame
}

const toStage = (b: Box, frame: Rect, view: View2D, cover: Point) => {
  const a = frameToStage({ x: b.x, y: b.y }, frame, view, cover)
  const z = frameToStage({ x: b.x + b.w, y: b.y + b.h }, frame, view, cover)
  return { x: a.x, y: a.y, w: z.x - a.x, h: z.y - a.y }
}

// Which box the pointer means, for the boxes drawn now. The layer never takes the pointer: it reads the stage's
// pointer events as they pass, so the loupe's click and drag, the hover cue and touch zoom see every event as before.
// A mouse or pen points by hovering; a finger by a tap, which another tap away from every box clears.
function useHotBox(layer: RefObject<HTMLDivElement | null>, scene: string, targets: RefObject<Rect[]>, inLens: (at: Point) => boolean) {
  const [hot, setHot] = useState<{ scene: string; i: number | null }>({ scene, i: null })
  const held = hot.scene === scene ? hot.i : null
  const now = useRef({ scene, held })
  now.current = { scene, held }

  useEffect(() => {
    const el = layer.current
    const region = el?.closest<HTMLElement>('[data-region="stage"]')
    if (!el || !region) return
    const point = (e: PointerEvent) => {
      const s = el.getBoundingClientRect()
      return { x: e.clientX - s.left, y: e.clientY - s.top }
    }
    const show = (i: number | null) => setHot((h) => (h.scene === now.current.scene && h.i === i ? h : { scene: now.current.scene, i }))
    const pick = (e: PointerEvent, edgePx: number) => {
      const s = el.getBoundingClientRect()
      const chips = new Map(
        [...el.querySelectorAll<HTMLElement>('[data-part="chip"]')].map((c) => {
          const r = c.getBoundingClientRect()
          return [Number(c.dataset.i), { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height }] as const
        }),
      )
      const list: BoxTarget[] = targets.current.map((box, i) => ({ box, chip: chips.get(i) ?? null }))
      const at = point(e)
      show(inLens(at) ? null : pickBox(list, at, edgePx, now.current.held))
    }
    let tap: { id: number; x: number; y: number; t: number } | null = null
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") {
        if (tap && tap.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) >= TAP_SLOP_PX) tap = null
        return
      }
      pick(e, EDGE_PX.fine)
    }
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== "touch") show(null)
    }
    const onDown = (e: PointerEvent) => {
      tap = e.pointerType === "touch" && e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null
    }
    const onUp = (e: PointerEvent) => {
      const t = tap
      tap = null
      if (!t || t.id !== e.pointerId || e.timeStamp - t.t > TAP_MS || Math.hypot(e.clientX - t.x, e.clientY - t.y) >= TAP_SLOP_PX) return
      pick(e, EDGE_PX.touch)
    }
    const onCancel = () => {
      tap = null
    }
    const options = { passive: true }
    region.addEventListener("pointermove", onMove, options)
    region.addEventListener("pointerleave", onLeave, options)
    region.addEventListener("pointerdown", onDown, options)
    region.addEventListener("pointerup", onUp, options)
    region.addEventListener("pointercancel", onCancel, options)
    return () => {
      region.removeEventListener("pointermove", onMove)
      region.removeEventListener("pointerleave", onLeave)
      region.removeEventListener("pointerdown", onDown)
      region.removeEventListener("pointerup", onUp)
      region.removeEventListener("pointercancel", onCancel)
    }
  }, [layer, targets, inLens])

  return held
}

// Where two boxes share a corner, as Leo's label and the RAM++ tag for one rider do, their chips would cover each
// other. In paint order each chip takes the highest place, at its corner or flush under a chip placed before it, inside
// its own box and the image, that covers none placed before it, or else the place that hides the least of any one of
// them, so no chip sits wholly over another where a place would show both. A chip the image's right edge cuts short
// shows its whole name while its box is the one meant, reaching left from that edge over the place it rests in, so
// hovering never moves a chip from under the pointer, nor any other chip.
function useChipsApart(layer: RefObject<HTMLDivElement | null>, rects: readonly Rect[], frame: Rect) {
  useLayoutEffect(() => {
    const spans = [...(layer.current?.querySelectorAll<HTMLElement>('[data-part="chip"]') ?? [])].sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i))
    const placed: Rect[] = []
    for (const span of spans) {
      const b = rects[Number(span.dataset.i)]
      if (!b) continue
      const [x, top, full] = [span.offsetLeft, span.offsetTop, span.offsetWidth]
      const room = frame.x + frame.w - x
      const w = Math.min(full, room)
      const hidden = (y: number) =>
        Math.max(0, ...placed.map((p) => (Math.max(0, Math.min(x + w, p.x + p.w) - Math.max(x, p.x)) * Math.max(0, Math.min(y + CHIP_H, p.y + p.h) - Math.max(y, p.y))) / (p.w * p.h || 1)))
      const lowest = Math.min(b.y + b.h, frame.y + frame.h) - CHIP_H
      const places = [top, ...placed.map((p) => p.y + p.h).filter((y) => y > top && y <= lowest)].sort((a, b) => a - b)
      let y = top
      for (const place of places) {
        if (hidden(y) === 0) break
        if (hidden(place) < hidden(y)) y = place
      }
      const dx = Math.min(0, room - full)
      span.style.translate = y === top && dx === 0 ? "" : `${dx}px ${y - top}px`
      placed.push({ x, y, w, h: CHIP_H })
    }
  })
}

// The lens is drawn on the stage's canvas, under this layer, so the layer leaves a hole where the lens and its rim
// stand, every frame the loupe or the touch zoom moves, and the loupe reads as lying over the boxes and their chips.
// It returns whether a point in the layer's pixels falls in that hole, where no box can be pointed at.
function useLensHole(layer: RefObject<HTMLDivElement | null>) {
  const { player } = useEditor()
  const controller = useLoupeController()
  const rimPx = useSetting("loupe.rimPx")
  const lens = useCallback(() => {
    const el = layer.current
    const p = controller.presented()
    if (!el || !p || p.scale <= 0 || p.opacity <= 0) return null
    const { clientWidth: w, clientHeight: h } = el
    const at = lensAt(p, controller.view(), controller.cover)
    return { x: at.x * w, y: at.y * h, r: (p.r * w + rimPx) * p.scale + 1 }
  }, [layer, controller, rimPx])
  useLayoutEffect(() => {
    const el = layer.current
    if (!el) return
    const cut = () => {
      const c = lens()
      const mask = c && `radial-gradient(circle at ${c.x}px ${c.y}px, transparent ${c.r}px, #000 ${c.r + 1}px)`
      for (const name of ["mask-image", "-webkit-mask-image"]) {
        if (mask) el.style.setProperty(name, mask)
        else el.style.removeProperty(name)
      }
    }
    cut()
    const offs = [controller.onFrame(cut), stageViewOf(player).subscribe(cut)]
    return () => {
      for (const off of offs) off()
    }
  }, [layer, controller, lens, player])
  return useCallback(
    (at: Point) => {
      const c = lens()
      return !!c && Math.hypot(at.x - c.x, at.y - c.y) <= c.r
    },
    [lens],
  )
}

// ST1 to ST4, ST6: with BBOX on, boxes for the current frame follow the playhead and use the chosen labels and confidence floor.
// Each box has its label's color and a chip naming it. Larger boxes paint first so inner boxes and chips stay visible.
// The box the pointer means paints over the others with its chip, and the rest dim. All of it stays under the loupe.
// The decorative layer has a separate status line for assistive technology.
function Boxes() {
  const { manifest } = useEditor()
  const { controller, focus } = useTagInteraction()
  const on = useBboxVisible()
  const show = useSetting("bbox.show")
  const minConf = useSetting("bbox.minConf")
  const strokePx = useSetting("overlay.strokePx")
  const fill = useSetting("overlay.fill")
  const chips = useSetting("overlay.chips")
  const onFrame = useBoxedRound()
  const labels = useLabels()
  const layer = useRef<HTMLDivElement>(null)
  const frame = useFrameRect(layer, manifest.view.V_Key)
  // ZM1: the boxes stay on their spots while the media zooms.
  const view = useStageView()
  const inLens = useLensHole(layer)

  // The normal public overlay shows the same reviewed count labels as the
  // research panel. RAM++ boxes remain available only via the diagnostic
  // "tags"/"all" developer settings.
  const shownLabels = show === "labels" ? labels.filter(isReviewedTag) : labels
  const listed = on && onFrame > 0 ? bboxesOn(shownLabels, manifest.stats, round(onFrame), show, minConf, manifest.run?.D_BoxThr ?? minConf) : []
  const status = on && onFrame > 0 ? bboxStatus(listed, round(onFrame)) : ""
  const drawn = listed.toSorted((a, b) => b.box.w * b.box.h - a.box.w * a.box.h)
  const cover = stageCover(manifest.view)
  const rects = drawn.map(({ box }) => toStage(box, frame, view, cover))
  const targets = useRef(rects)
  targets.current = rects
  const scene = `${on}|${onFrame}|${show}|${minConf}|${chips}|${labels.map((l) => l.L_Id).join(",")}`
  const hot = useHotBox(layer, scene, targets, inLens)
  const hotTag = hot === null ? null : drawn[hot]?.label.L_Id ?? null
  // A stage hover keeps the individual box's original paint priority; the
  // same semantic label links every surface. No pointer interception.
  useLayoutEffect(() => { controller.preview("stage", hotTag) }, [controller, hotTag, scene])
  useEffect(() => () => controller.clear("stage"), [controller])
  useChipsApart(layer, rects, frame)
  const activeHot = focus?.source === "stage" ? hot : null
  const related = (i: number) => !!focus && tagKey(drawn[i]!.label.L_Id) === focus.id
  const order = [...drawn.keys()].sort((a, b) => Number(related(a)) - Number(related(b)) || Number(a === activeHot) - Number(b === activeHot))

  return (
    <div ref={layer} data-part="box-layer">
      {drawn.length > 0 && (
        <div data-part="boxes" data-hot={activeHot === null ? undefined : ""} data-tag-focus={!!focus || undefined} aria-hidden style={{ "--box-stroke": `${strokePx}px` } as CSSProperties}>
          <svg>
            {order.map((i) => {
              const { label } = drawn[i]!
              const b = rects[i]!
              return (
                <rect
                  key={i}
                  data-part="box"
                  data-label={label.L_Id}
                  data-i={i}
                  data-hot={i === activeHot ? "" : undefined}
                  data-tag-active={related(i) || undefined}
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
            order.map((i) => {
              const { label } = drawn[i]!
              const b = rects[i]!
              // A box the zoom has panned off the stage takes its chip with it.
              if (b.x + b.w < frame.x || b.x > frame.x + frame.w || b.y + b.h < frame.y || b.y > frame.y + frame.h) return null
              return (
                <span
                  key={i}
                  data-part="chip"
                  data-label={label.L_Id}
                  data-i={i}
                  data-hot={i === activeHot ? "" : undefined}
                  data-tag-active={related(i) || undefined}
                  style={
                    {
                      "--box": label.L_Color,
                      "--box-ink": inkOn(label.L_Color),
                      left: Math.min(Math.max(b.x, frame.x), frame.x + frame.w),
                      top: Math.min(Math.max(b.y, frame.y), frame.y + frame.h - CHIP_H),
                      maxWidth: i === activeHot ? frame.w : Math.max(0, frame.x + frame.w - Math.max(b.x, frame.x)),
                    } as CSSProperties
                  }
                >
                  <LabelName label={label} />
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

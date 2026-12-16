import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type RefObject } from "react"
import type { Phase } from "@/model/phase"
import type { Frame } from "@/model/types"
import type { Motion } from "@/motion/gsap"
import { hurry, landingOf, scenes, shortPan } from "@/motion/outro/camera"
import type * as GatherModule from "@/motion/outro/gather"
import type * as LayerModule from "@/motion/outro/layer"
import type { Layer, Plane, Point, Rect } from "@/motion/outro/layer"
import type * as PanModule from "@/motion/outro/pan"
import { useSettings } from "@/settings/store"
import type { HomeEvent } from "./machine"

// The layer, three.js, the stack, the grid and the pan, with GSAP, load with the auto rounds rather than in the first
// chunk.
let layerLoad: Promise<[typeof LayerModule, typeof GatherModule, typeof PanModule]> | undefined
const loadLayer = () => (layerLoad ??= Promise.all([import("@/motion/outro/layer"), import("@/motion/outro/gather"), import("@/motion/outro/pan")]))

type Props = {
  phase: Phase
  frames: readonly Frame[]
  aspect: number
  root: RefObject<HTMLDivElement | null>
  motion: Motion | null
  editorReady: boolean
  // Skipped or landed: the intro takes no input and leaves once the editor under it is ready.
  leaving: boolean
  still: boolean
  // The auto rounds are on: load the layer's code while the prompts still type.
  load: boolean
  // The last rounds are on: decode the planes' bitmaps while they run.
  prepare: boolean
  dispatch: Dispatch<HomeEvent>
}

// The prompts fade as the images gather, and the grid lays out in the thread's box; Gemini's header, composer and
// surface stay for the pan.
const CHROME = '[data-part="thread"]'
const EDITOR = '[data-part="editor"]'
const STAGE = '[data-region="stage"] [data-kit="display-screen"]'
const mids = (frames: readonly Frame[]) => frames.map((f) => `/media/${f.F_Src.mid}`)
const editorOf = () => document.querySelector<HTMLElement>(EDITOR)
// Rectangles in the planes' layout: from the intro's top left, less how far a resize has moved that layout.
const rectOf = (el: Element, origin: Point): Rect => {
  const r = el.getBoundingClientRect()
  return { x: r.x - origin.x, y: r.y - origin.y, width: r.width, height: r.height }
}
const radiusOf = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0

// Plane i over frame i + 1's image in the chat. The images the chat has scrolled away wait just above the viewport,
// newest lowest, so they arrive from the top as the thread would have brought them.
function startPlanes(root: HTMLElement, frames: readonly Frame[]): Plane[] {
  const origin = root.getBoundingClientRect()
  const last = frames.length
  const lastReply = root.querySelector(`[data-part="reply"][data-round="${last}"]`)
  const fallback = lastReply ? rectOf(lastReply, origin) : { x: 0, y: 0, width: 400, height: 536 }
  return frames.map((f) => {
    const round = f.F_Round
    const reply = root.querySelector(`[data-part="reply"][data-round="${round}"]`)
    const r = reply ? rectOf(reply, origin) : fallback
    const above = -r.height / 2 - (last - round) * 6
    const y = !reply || r.y + r.height < 0 ? above : r.y + r.height / 2
    return { x: r.x + r.width / 2, y, w: r.width, h: r.height, rot: 0, z: 0, opacity: 1, blur: 0, radius: reply ? radiusOf(reply) : 16 }
  })
}

function bounds(planes: readonly Plane[], scale: number, group: Point, offset: Point): Rect {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of planes) {
    const x = offset.x + group.x + (p.x - group.x) * scale
    const y = offset.y + group.y + (p.y - group.y) * scale
    const t = (p.rot * Math.PI) / 180
    const [cos, sin] = [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))]
    const hx = ((p.w * cos + p.h * sin) * scale) / 2
    const hy = ((p.w * sin + p.h * cos) * scale) / 2
    x0 = Math.min(x0, x - hx)
    y0 = Math.min(y0, y - hy)
    x1 = Math.max(x1, x + hx)
    y1 = Math.max(y1, y + hy)
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
}

// Moves the intro and the analyzer where the camera puts them. The pan holds the canvas still over the viewport, so the
// planes move by the layer's own camera; the short pan carries the canvas up with the intro, planes and all.
function mover(root: HTMLElement, editor: HTMLElement, height: number, canvas: HTMLElement | null) {
  return (cam: number) => {
    const s = scenes(cam, height)
    root.style.transform = `translate3d(0, ${s.intro}px, 0)`
    editor.style.transform = `translate3d(0, ${s.editor}px, 0)`
    if (canvas) canvas.style.transform = `translate3d(0, ${s.canvas}px, 0)`
  }
}

// The analyzer shows below the intro for the move, and the page must not grow a scrollbar for it.
function uncover(editor: HTMLElement) {
  editor.style.opacity = "1"
  document.documentElement.style.overflow = "hidden"
}

type Run = {
  gsap: Motion["gsap"] | null
  layer: Layer | null
  order: readonly number[]
  resize: ResizeObserver | null
  gather: GSAPTimeline | null
  breath: GSAPTween | null
  // The tap target: the pile and the label below it, kept aligned as the viewport resizes.
  bounds: (() => Rect) | null
  // Set with the tap; the pan's timeline follows once its code has loaded.
  panned: boolean
  pan: GSAPTimeline | null
  exit: { kill(): void } | null
  landed: boolean
}

// The outro (OT1–OT7): one canvas gathers the chat images into a stack, spreads them into a grid, and folds the grid
// into a pile that breathes until a tap. Then the camera pans down a viewport as the cards trail into the screen.
// On the pan's last frame the stage picture
// shows, the canvas goes and the phase reaches the editor, in one task. "Skip intro" and Esc run the short pan from wherever the intro is. Under reduced
// motion it is a crossfade.
export function Outro({ phase, frames, aspect, root, motion, editorReady, leaving, still, load, prepare, dispatch }: Props) {
  const s = useSettings()
  const [tap, setTap] = useState<Rect | null>(null)
  const run = useRef<Run>({ gsap: null, layer: null, order: [], resize: null, gather: null, breath: null, bounds: null, panned: false, pan: null, exit: null, landed: false })
  const tapButton = useRef<HTMLButtonElement>(null)
  const settings = useRef(s)
  const gone = useRef(leaving)
  useLayoutEffect(() => {
    settings.current = s
    gone.current = leaving
  })
  // The outro keeps its layer from its first frame until the intro unmounts, through the pan and a skip.
  const [begun, setBegun] = useState(false)
  if (phase.tag === "outro" && !begun) setBegun(true)
  const started = begun && !!motion && editorReady
  const panning = phase.tag === "outro" && phase.step === "panning"

  useEffect(() => {
    if (load && !still) void loadLayer().catch(() => {})
  }, [load, still])
  useEffect(() => {
    if (prepare && !still) void loadLayer().then(([m]) => m.prepare(mids(frames)), () => {})
  }, [prepare, still, frames])

  useEffect(() => {
    const r = run.current
    if (!started || gone.current || r.layer) return
    if (still) {
      dispatch({ type: "LANDED" })
      return
    }
    const el = root.current
    const editor = editorOf()
    if (!el || !editor || !motion) return
    const { gsap } = motion
    r.gsap = gsap
    let live = true
    editor.dataset.outro = ""
    void (async () => {
      const [m, g] = await loadLayer()
      const sources = await m.prepare(mids(frames))
      if (!live || gone.current) return
      const view = { width: el.clientWidth, height: el.clientHeight }
      const planes = startPlanes(el, frames)
      const layer = m.createLayer({ host: el, sources, frameOf: (i) => i, planes, view })
      r.layer = layer
      await layer.warm()
      if (!live || layer.probe.disposed || gone.current) return
      r.order = g.stackOrder(planes.length, settings.current["outro.seed"])
      const thread = el.querySelector(CHROME)
      const area = thread ? rectOf(thread, el.getBoundingClientRect()) : { x: 0, y: 0, ...view }
      r.resize = new ResizeObserver(() => {
        layer.resize({ width: el.clientWidth, height: el.clientHeight })
        if (r.bounds) setTap(r.bounds())
      })
      r.resize.observe(el)
      el.dataset.outro = ""
      layer.render()
      gsap.ticker.add(layer.render)
      const moment = (mo: GatherModule.Moment) => (layer.probe.moment = mo)
      r.gather = g.gather({ gsap, settings: settings.current, view, area, aspect, planes, group: layer.group, chrome: [...el.querySelectorAll(CHROME)], moment })
      r.gather.eventCallback("onComplete", () => {
        dispatch({ type: "OUTRO_DONE" })
        r.breath = g.breathe({ gsap, settings: settings.current, group: layer.group })
        r.bounds = () => {
          const b = bounds(planes, g.BREATH_SCALE, layer.group, layer.offset)
          const center = layer.group.x + layer.offset.x
          const half = Math.max(center - b.x, b.x + b.width - center, 75)
          return { ...b, x: center - half, width: 2 * half, height: b.height + g.PILE_LABEL }
        }
        setTap(r.bounds())
      })
    })()
    return () => {
      live = false
      // A layer this run made but never started goes, so a second run starts clean.
      if (r.layer && !r.gather) {
        r.layer.dispose()
        r.layer = null
      }
    }
  }, [started, still, root, motion, frames, aspect, dispatch])

  // OT3: the pan from the pile at rest. It runs to its end through a skip, which only hurries it.
  useEffect(() => {
    const r = run.current
    const el = root.current
    const editor = editorOf()
    const layer = r.layer
    const gsap = r.gsap
    if (!panning || !layer || !gsap || !el || !editor || r.panned) return
    r.panned = true
    r.breath?.kill()
    r.breath = null
    r.bounds = null
    setTap(null)
    const height = el.clientHeight
    const at = el.getBoundingClientRect()
    const screen = editor.querySelector(STAGE)
    const stage = screen?.getBoundingClientRect() ?? new DOMRect(0, 0, 0, 0)
    const target = { ...landingOf(stage, { x: at.x + layer.offset.x, y: at.y + layer.offset.y }, height), radius: screen ? radiusOf(screen) : 0 }
    const move = mover(el, editor, height, layer.canvas)
    uncover(editor)
    move(0)
    void loadLayer().then(([, , p]) => {
      if (layer.probe.disposed) return
      r.pan = p.pan({
        gsap,
        settings: settings.current,
        planes: layer.planes,
        order: r.order,
        group: layer.group,
        camera: layer.camera,
        height,
        target,
        move,
        moment: (mo) => (layer.probe.moment = mo),
      })
      r.pan.eventCallback("onComplete", () => {
        gsap.ticker.remove(layer.render)
        r.resize?.disconnect()
        layer.probe.lead = layer.rectOf(r.order[0]!)
        layer.probe.moment = "landed"
        delete editor.dataset.outro
        layer.dispose()
        r.landed = true
        dispatch({ type: "LANDED" })
        dispatch({ type: "GONE" })
      })
      if (gone.current) hurry(r.pan, settings.current)
    })
  }, [panning, root, dispatch])

  // OT5: a skip runs the short pan from wherever the intro is, or hurries the pan under way. Under reduced motion, and
  // without GSAP, the intro fades instead (AX1).
  useEffect(() => {
    const r = run.current
    const el = root.current
    const editor = editorOf()
    if (!leaving || !editorReady || !el || !editor || r.landed || r.exit) return
    if (r.panned) {
      if (r.pan) hurry(r.pan, settings.current)
      return
    }
    if (still || !motion) {
      const fade = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: settings.current["a11y.reducedFadeMs"], fill: "forwards" })
      fade.finished.then(
        () => dispatch({ type: "GONE" }),
        () => {},
      )
      return () => fade.cancel()
    }
    r.gather?.kill()
    r.breath?.kill()
    r.breath = null
    r.bounds = null
    setTap(null)
    delete editor.dataset.outro
    uncover(editor)
    const move = mover(el, editor, el.clientHeight, null)
    move(0)
    const tween = shortPan({ gsap: motion.gsap, settings: settings.current, camera: { y: 0 }, height: el.clientHeight, move })
    tween.eventCallback("onComplete", () => {
      if (r.layer) {
        motion.gsap.ticker.remove(r.layer.render)
        r.layer.dispose()
      }
      dispatch({ type: "GONE" })
    })
    r.exit = tween
  }, [leaving, editorReady, still, motion, root, dispatch])

  useEffect(() => {
    if (tap) tapButton.current?.focus({ preventScroll: true })
  }, [tap])

  // Everything the outro holds goes with the intro, wherever it stopped.
  useEffect(
    () => () => {
      const r = run.current
      r.gather?.kill()
      r.breath?.kill()
      r.pan?.kill()
      r.exit?.kill()
      r.resize?.disconnect()
      if (r.layer) {
        r.gsap?.ticker.remove(r.layer.render)
        r.layer.dispose()
      }
      const editor = editorOf()
      if (editor) {
        delete editor.dataset.outro
        editor.style.opacity = ""
        editor.style.transform = ""
      }
      document.documentElement.style.overflow = ""
    },
    [],
  )

  if (!tap || phase.tag !== "outro" || phase.step !== "resting") return null
  // The whole pile is the button, with its label under it.
  return (
    <button
      ref={tapButton}
      type="button"
      data-part="outro-tap"
      onClick={() => dispatch({ type: "TAP" })}
      className="focus-visible:outline-ring group absolute z-[2] flex items-end justify-center rounded-3xl text-sm focus-visible:outline-2 focus-visible:outline-offset-4"
      style={{ left: tap.x, top: tap.y, width: tap.width, height: tap.height }}
    >
      <span data-part="outro-label" className="bg-primary text-primary-foreground rounded-full px-5 py-2.5 font-medium transition-transform duration-150 group-active:scale-95">
        Show Analysis
      </span>
    </button>
  )
}

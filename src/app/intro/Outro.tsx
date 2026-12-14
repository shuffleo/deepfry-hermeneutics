import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type RefObject } from "react"
import type { Phase } from "@/model/phase"
import type { Frame } from "@/model/types"
import type { Motion } from "@/motion/gsap"
import type * as LayerModule from "@/motion/outro/layer"
import type { Layer } from "@/motion/outro/layer"
import { landings, VARIANTS, type Outro as OutroContext, type Plane, type Rect, type Variant } from "@/motion/outro/variants"
import { useSettings } from "@/settings/store"
import type { HomeEvent } from "./machine"

let layerLoad: Promise<typeof LayerModule> | undefined
const loadLayer = () => (layerLoad ??= import("@/motion/outro/layer"))

type Props = {
  phase: Phase
  frames: readonly Frame[]
  aspect: number
  root: RefObject<HTMLDivElement | null>
  motion: Motion | null
  editorReady: boolean
  still: boolean
  // The last rounds are on: decode the planes' bitmaps while they run.
  prepare: boolean
  dispatch: Dispatch<HomeEvent>
}

const CHROME = '[data-part="surface"], [data-part="intro"] > header, [data-part="thread"], [data-part="composer"], [data-part="disclaimer"]'
const mids = (frames: readonly Frame[]) => frames.map((f) => `/media/${f.F_Src.mid}`)
const frameOf = (plane: number) => Math.max(plane - 1, 0)
const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect()
  return { x: r.x, y: r.y, width: r.width, height: r.height }
}
const radiusOf = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0

// Each plane over its image in the chat. The images the chat has scrolled away wait just above the viewport, newest
// lowest, so they arrive from the top as the thread would have brought them.
function startPlanes(root: HTMLElement, frames: readonly Frame[]): Plane[] {
  const last = frames.length
  const planes: Plane[] = []
  for (let i = 0; i <= last; i++) {
    const round = frameOf(i) + 1
    const reply = root.querySelector(`[data-part="reply"][data-round="${round}"]`)
    const r = reply ? rectOf(reply) : { x: 0, y: -1000, width: 400, height: 536 }
    const above = -r.height / 2 - (last - round) * 6
    const y = r.y + r.height < 0 ? above : r.y + r.height / 2
    planes.push({ x: r.x + r.width / 2, y, w: r.width, h: r.height, rot: 0, z: 0, opacity: 1, blur: 0, radius: reply ? radiusOf(reply) : 16 })
  }
  return planes
}

function targetsOf(editor: HTMLElement) {
  const screen = editor.querySelector('[data-region="stage"] [data-kit="display-screen"]')
  const tiles = new Map<number, Rect>()
  const radii = new Map<number, number>()
  for (const el of editor.querySelectorAll<HTMLElement>("[data-tile]")) {
    const round = Number(el.dataset.round)
    tiles.set(round, rectOf(el))
    radii.set(round, radiusOf(el))
  }
  return { stage: screen ? rectOf(screen) : { x: 0, y: 0, width: 0, height: 0 }, stageRadius: screen ? radiusOf(screen) : 0, tiles, radii }
}

function bounds(planes: readonly Plane[], scale: number, group: { x: number; y: number }): Rect {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of planes) {
    const x = group.x + (p.x - group.x) * scale
    const y = group.y + (p.y - group.y) * scale
    const half = (Math.max(p.w, p.h) * scale) / 2
    x0 = Math.min(x0, x - half)
    y0 = Math.min(y0, y - half)
    x1 = Math.max(x1, x + half)
    y1 = Math.max(y1, y + half)
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
}

type Run = { layer: Layer; context: OutroContext; variant: Variant; breath: { kill(): void } | null }

// The outro (OT1–OT7): one canvas takes the chat's images and carries them into the editor, which waits under the intro
// at opacity 0 with its stage picture and tiles hidden. The last frame shows every plane on its target; in the same
// task the targets show, the canvas goes and the phase reaches the editor. Under reduced motion it is the crossfade.
export function Outro({ phase, frames, aspect, root, motion, editorReady, still, prepare, dispatch }: Props) {
  const s = useSettings()
  const [tap, setTap] = useState<Rect | null>(null)
  const layerOf = useRef<Layer | null>(null)
  const run = useRef<Run | null>(null)
  const tapButton = useRef<HTMLButtonElement>(null)
  const settings = useRef(s)
  useLayoutEffect(() => {
    settings.current = s
  })
  const variantId = phase.tag === "outro" ? phase.variant : null
  const started = variantId !== null && !!motion && editorReady
  const dealing = phase.tag === "outro" && phase.step === "dealing"

  useEffect(() => {
    if (prepare && !still) void loadLayer().then((m) => m.prepare(mids(frames)), () => {})
  }, [prepare, still, frames])

  useEffect(() => {
    if (!started || !variantId) return
    if (still) {
      dispatch({ type: "LANDED" })
      return
    }
    const el = root.current
    const editor = document.querySelector<HTMLElement>('[data-part="editor"]')
    if (!el || !editor || !motion) return
    const { gsap } = motion
    let live = true
    let gather: GSAPTimeline | null = null
    editor.dataset.outro = ""
    void (async () => {
      const m = await loadLayer()
      const sources = await m.prepare(mids(frames))
      await Promise.all([...editor.querySelectorAll<HTMLImageElement>("img[data-tile]")].map((img) => img.decode().catch(() => {})))
      if (!live) return
      const view = { width: el.clientWidth, height: el.clientHeight }
      const planes = startPlanes(el, frames)
      const layer = m.createLayer({ host: el, sources, frameOf, planes, view })
      layerOf.current = layer
      await layer.warm()
      if (!live || layer.probe.disposed) return
      const t = targetsOf(editor)
      const landing = landings(frames.length, t.stage, t.tiles)
      const context: OutroContext = {
        gsap,
        settings: settings.current,
        view,
        aspect,
        planes,
        landings: landing,
        radii: landing.map((l) => (l.key === "stage" || l.behind ? t.stageRadius : (t.radii.get(l.round) ?? 0))),
        group: layer.group,
        chrome: [...el.querySelectorAll(CHROME)],
        editor,
        moment: (moment) => (layer.probe.moment = moment),
        landed: (i) => layer.probe.landed.push(landing[i]!.key),
      }
      const variant = VARIANTS[variantId]
      run.current = { layer, context, variant, breath: null }
      el.dataset.outro = ""
      layer.render()
      gsap.ticker.add(layer.render)
      const current = run.current
      gather = variant.gather(context).timeScale(settings.current["outro.pace"])
      gather.eventCallback("onComplete", () => {
        if (!variant.deal) return handover(current, dispatch, gsap)
        dispatch({ type: "OUTRO_DONE" })
        const breathMs = settings.current["intro.breathMs"]
        current.breath = gsap.to(layer.group, { scale: 1.04, duration: breathMs / 2000, ease: "sine.inOut", yoyo: true, repeat: -1 })
        setTap(bounds(planes, 1.04, layer.group))
      })
    })()
    return () => {
      live = false
      gather?.kill()
      run.current?.breath?.kill()
      if (layerOf.current) gsap.ticker.remove(layerOf.current.render)
      // Skipped mid-outro: the editor shows in full under the intro's fade, which takes the canvas with it.
      delete editor.dataset.outro
      editor.style.opacity = ""
    }
  }, [started, variantId, still, root, motion, frames, aspect, dispatch])

  useEffect(() => {
    const r = run.current
    if (!dealing || !r?.variant.deal || !motion) return
    r.breath?.kill()
    r.breath = null
    setTap(null)
    const deal = r.variant.deal(r.context).timeScale(settings.current["outro.pace"])
    deal.eventCallback("onComplete", () => handover(r, dispatch, motion.gsap))
    return () => {
      deal.kill()
    }
  }, [dealing, motion, dispatch])

  useEffect(() => {
    if (tap) tapButton.current?.focus({ preventScroll: true })
  }, [tap])

  // The layer outlives a skip so the intro's fade can take it, and goes with the intro.
  useEffect(
    () => () => {
      layerOf.current?.dispose()
    },
    [],
  )

  if (!tap || phase.tag !== "outro" || phase.step !== "awaiting-tap") return null
  return (
    <button
      ref={tapButton}
      type="button"
      data-part="outro-tap"
      onClick={() => dispatch({ type: "TAP" })}
      className="text-muted-foreground focus-visible:outline-ring absolute z-[2] flex items-end justify-center rounded-3xl pb-0 text-sm focus-visible:outline-2 focus-visible:outline-offset-4"
      style={{ left: tap.x, top: tap.y, width: tap.width, height: tap.height + 36 }}
    >
      Open the editor
    </button>
  )
}

function handover(r: Run, dispatch: Dispatch<HomeEvent>, gsap: Motion["gsap"]) {
  gsap.ticker.remove(r.layer.render)
  r.layer.probe.moment = "landed"
  const editor = r.context.editor
  delete editor.dataset.outro
  editor.style.opacity = "1"
  r.layer.dispose()
  dispatch({ type: "LANDED" })
}

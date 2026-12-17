import { useEffect, useRef, useState } from "react"
import { useEditor } from "@/app/context"
import { useMedia } from "@/app/useMedia"
import { Button } from "@/kit/ui/button"
import { mediaUrl } from "@/model/media"
import { gsap } from "@/motion/gsap"
import { createLayer, prepare, type Layer, type Point, type Rect } from "@/motion/outro/layer"
import { settingsStore } from "@/settings/store"
import { demoStore } from "../store"
import { frameOf, landings, stackGrid, stackGridParams, type StackGrid } from "./stackGrid"
import "./outro.css"

type Step = "idle" | "loading" | "gathering" | "resting" | "dealing" | "landed"
type Run = { layer: Layer; context: StackGrid; host: HTMLElement; shell: HTMLElement; breath: GSAPTween | null; tl: GSAPTimeline | null }

const STAGE = '[data-region="stage"] [data-kit="display-screen"]'
const rectOf = (el: Element, origin: Point): Rect => {
  const r = el.getBoundingClientRect()
  return { x: r.x - origin.x, y: r.y - origin.y, width: r.width, height: r.height }
}
const radiusOf = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0

// The stage and every tile, read from the page as the run starts and again as the deal starts.
function targetsOf(host: HTMLElement, shell: HTMLElement, frames: number) {
  const origin = host.getBoundingClientRect()
  const screen = shell.querySelector(STAGE)
  const stage = screen ? rectOf(screen, origin) : { x: 0, y: 0, width: 0, height: 0 }
  const stageRadius = screen ? radiusOf(screen) : 0
  const tiles = new Map<number, Rect>()
  const radii = new Map<number, number>()
  for (const el of shell.querySelectorAll<HTMLElement>("[data-tile]")) {
    tiles.set(Number(el.dataset.round), rectOf(el, origin))
    radii.set(Number(el.dataset.round), radiusOf(el))
  }
  const out = landings(frames, stage, tiles)
  return { landings: out, radii: out.map((l) => (l.key === "stage" || l.behind ? stageRadius : (radii.get(l.round) ?? 0))) }
}

// OT8: the stack-grid outro the analyzer had before the pan, run over the strip demo. The images lift off the stage
// and the tiles, gather into the outro's stack, spread into a loose grid and close into a cluster that breathes until
// "Deal", then deal back onto the stage and the tiles.
export function StackGridDemo() {
  const { manifest } = useEditor()
  const still = useMedia("(prefers-reduced-motion: reduce)")
  const keys = useRef<HTMLDivElement>(null)
  const run = useRef<Run | null>(null)
  const [step, setStep] = useState<Step>("idle")
  const [runs, setRuns] = useState(0)

  useEffect(() => {
    if (!still) setRuns((n) => n || 1)
  }, [still])

  useEffect(() => {
    const shell = keys.current?.closest<HTMLElement>('[data-part="editor"]')
    if (!runs || !shell) return
    let live = true
    const host = document.createElement("div")
    host.dataset.part = "demo-outro"
    host.setAttribute("aria-hidden", "true")
    shell.append(host)
    setStep("loading")
    void (async () => {
      const sources = await prepare(manifest.frames.map((f) => mediaUrl(f.F_Src.mid)))
      await Promise.all([...shell.querySelectorAll<HTMLImageElement>("img[data-tile]")].map((img) => img.decode().catch(() => {})))
      if (!live) return
      const targets = targetsOf(host, shell, manifest.frames.length)
      const planes = targets.landings.map(({ rect }, i) => ({
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        w: rect.width,
        h: rect.height,
        rot: 0,
        z: 0,
        opacity: 1,
        blur: 0,
        radius: targets.radii[i]!,
      }))
      const layer = createLayer({ host, sources, frameOf, planes, view: { width: host.clientWidth, height: host.clientHeight } })
      await layer.warm()
      if (!live || layer.probe.disposed) return
      const context: StackGrid = {
        gsap,
        params: stackGridParams(demoStore().get()),
        view: { width: host.clientWidth, height: host.clientHeight },
        aspect: manifest.view.V_AspectW / manifest.view.V_AspectH,
        planes,
        ...targets,
        group: layer.group,
        moment: (m) => (layer.probe.moment = m),
        landed: (i) => layer.probe.landed.push(context.landings[i]!.key),
      }
      const r: Run = { layer, context, host, shell, breath: null, tl: null }
      run.current = r
      shell.dataset.outro = ""
      layer.render()
      gsap.ticker.add(layer.render)
      setStep("gathering")
      r.tl = stackGrid.gather(context).eventCallback("onComplete", () => {
        r.breath = gsap.to(layer.group, {
          scale: 1.04,
          duration: settingsStore().get()["outro.breathMs"] / 2000,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        })
        setStep("resting")
      })
    })()
    return () => {
      live = false
      const r = run.current
      run.current = null
      if (r) {
        r.tl?.kill()
        r.breath?.kill()
        gsap.ticker.remove(r.layer.render)
        r.layer.dispose()
      }
      delete shell.dataset.outro
      host.remove()
    }
  }, [runs, manifest])

  const deal = () => {
    const r = run.current
    if (!r) return
    r.breath?.kill()
    r.breath = null
    Object.assign(r.context, targetsOf(r.host, r.shell, manifest.frames.length))
    setStep("dealing")
    r.tl = stackGrid.deal(r.context).eventCallback("onComplete", () => {
      gsap.ticker.remove(r.layer.render)
      r.layer.probe.moment = "landed"
      delete r.shell.dataset.outro
      r.layer.dispose()
      setStep("landed")
    })
  }

  return (
    <div ref={keys} data-part="demo-outro-keys" data-step={step}>
      {step === "resting" ? (
        <Button tone="primary" onClick={deal}>
          Deal
        </Button>
      ) : (
        <Button disabled={step !== "idle" && step !== "landed"} onClick={() => setRuns((n) => n + 1)}>
          {runs ? "Replay outro" : "Play outro"}
        </Button>
      )}
    </div>
  )
}

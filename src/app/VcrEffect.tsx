import { useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react"
import { cubicBezier } from "@/model/ease"
import { useSettings } from "@/settings/store"
import { useEditor } from "./context"
import { drawMix, drawWrapped, type SourceMix } from "./sourceMix"
import { snowFrame, trackingFrame } from "./vcrNoise"
import { blendVcr, OFF, profileOf, vcrMode, type VcrMode, type VcrProfile } from "./vcrProfile"
import "@/styles/vcr.css"

const number = (v: number) => Number(v.toFixed(3))
const clamp = (v: number) => Math.max(0, Math.min(1, v))

// The player and these canvases have independent lifetimes. A model switch
// mixes real pixels above the two model renderers, and then reveals the live
// renderer only after roll, defocus, and crossfade have finished.
export function VcrEffect({ mix, capture }: { mix: RefObject<SourceMix | null>; capture: () => HTMLCanvasElement | null }) {
  const { player, sourceTransition } = useEditor()
  const settings = useSettings()
  const read = () => player.snapshot().state.tag === "shuttling"
  const shuttling = useSyncExternalStore(player.subscribe, read, read)
  const mode = vcrMode(!!sourceTransition, shuttling)
  const [reduced, setReduced] = useState(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches)
  useLayoutEffect(() => {
    if (typeof matchMedia !== "function") return
    const preference = matchMedia("(prefers-reduced-motion: reduce)")
    const change = () => setReduced(preference.matches)
    preference.addEventListener("change", change)
    return () => preference.removeEventListener("change", change)
  }, [])
  const layer = useRef<HTMLDivElement>(null)
  const composite = useRef<HTMLCanvasElement>(null)
  const tracking = useRef<HTMLCanvasElement>(null)
  const snow = useRef<HTMLCanvasElement>(null)
  const rendered = useRef<VcrProfile>(OFF)
  const previous = useRef<VcrMode>("idle")
  const phase = useRef(0)
  const liveRoll = useRef<{ picture: HTMLCanvasElement; at: number } | null>(null)

  useLayoutEffect(() => {
    const overlay = layer.current!
    const screen = overlay.parentElement!
    const mixCanvas = composite.current!
    const trackingCanvas = tracking.current!
    const snowCanvas = snow.current!
    const canDraw = typeof CanvasRenderingContext2D !== "undefined"
    const mixCtx = canDraw ? mixCanvas.getContext("2d", { alpha: false }) : null
    const trackingCtx = canDraw ? trackingCanvas.getContext("2d") : null
    const snowCtx = canDraw ? snowCanvas.getContext("2d") : null
    const enabled = settings["vcr.enabled"]
    const goal = profileOf(settings, mode, reduced)
    const last = previous.current
    previous.current = mode
    const from = rendered.current
    const start = performance.now()
    const duration = !enabled ? 0 : mode === "idle" || (last === "switch" && mode === "shuttle") ? settings["vcr.releaseMs"] : settings["vcr.attackMs"]
    const easing = cubicBezier(settings["vcr.ease"])
    // Settle at the nearest tape seam instead of jumping from an arbitrary
    // rolling offset to zero at the end of the recovery.
    const releasePhase = phase.current
    const seam = Math.round(releasePhase)
    let previousTime = start
    let animationElapsed = 0
    let readyForRevealAt: number | undefined
    let raf = 0
    let timer = 0
    let lastNoise = -1
    let snowPixels: ImageData | null = null
    let snowDrawn = false
    let trackingAge = -1, trackingPosition = -1
    const css = new Map<string, string>()
    const set = (key: string, value: string | number) => {
      const next = String(value)
      if (css.get(key) === next) return
      css.set(key, next)
      screen.style.setProperty(`--vcr-${key}`, next)
    }
    const size = (canvas: HTMLCanvasElement, w: number, h: number) => {
      if (canvas.width === w && canvas.height === h) return false
      canvas.width = w; canvas.height = h
      return true
    }
    screen.dataset.vcrEnabled = String(enabled)
    screen.dataset.vcrMode = enabled ? mode : "off"
    const paint = (now: number) => {
      // A cold decode or shader upload can temporarily block rendering.
      // Advance the effect by presented-frame time, not the entire stall:
      // a missed frame must not jump from normal image to opaque static.
      const dt = Math.min(50, Math.max(0, now - previousTime))
      previousTime = now
      // Once the incoming picture is available, bound recovery by wall time
      // even when a slow device presents only a few frames per second.
      animationElapsed = mode !== "switch" && mix.current ? now - start : animationElapsed + dt
      const p = blendVcr(from, goal, animationElapsed, duration, settings["vcr.ease"])
      rendered.current = p
      const elapsed = clamp(duration <= 0 ? 1 : animationElapsed / duration)
      const e = clamp(easing(elapsed))
      if (goal.roll > 0) phase.current = (phase.current + dt * p.roll / Math.max(100, p.rollMs)) % 1
      else phase.current = releasePhase + (seam - releasePhase) * e
      // The Pen's wobbley is vertical, one pixel over a 100 ms cycle.
      const wobble = p.wobble * (1 - (now % 100) / 100)
      const w = Math.max(1, Math.round(screen.clientWidth))
      const h = Math.max(1, Math.round(screen.clientHeight))
      set("wobble-y", `${number(wobble)}px`)
      set("blur", `${number(p.blur)}px`)
      set("vignette", number(p.vignette))
      set("scanlines", number(p.scanlines))
      set("opacity", number(p.opacity))

      const active = mix.current
      let compositeOpacity = 0
      if (active && mixCtx) {
        // Let the outgoing and incoming real images overlap in an opaque
        // canvas. Fade down the static and blur in parallel, not by cutting.
        const tail = Math.min(120, settings["vcr.sourceFadeMs"] * .2)
        const mixDone = !active.incoming || (active.readyAt !== undefined && now >= active.readyAt + active.duration)
        if (mode !== "switch" && elapsed >= 1 && mixDone) readyForRevealAt ??= now
        compositeOpacity = readyForRevealAt === undefined ? 1 : tail <= 0 ? 0 : 1 - clamp((now - readyForRevealAt) / tail)
        if (compositeOpacity > 0) {
          size(mixCanvas, w, h)
          drawMix(mixCtx, active, now, -phase.current * h + wobble)
        } else {
          mix.current = null
        }
      } else if (mixCtx && (p.roll > .001 || (p.roll === 0 && elapsed < 1 && releasePhase !== seam))) {
        // Roll is independently tweakable in all profiles. For normally
        // unrolled playback this branch never captures the WebGL renderer.
        if (!liveRoll.current || now - liveRoll.current.at >= 83) {
          const picture = capture()
          if (picture) liveRoll.current = { picture, at: now }
        }
        if (liveRoll.current) {
          size(mixCanvas, w, h)
          drawWrapped(mixCtx, liveRoll.current.picture, w, h, -phase.current * h + wobble)
          compositeOpacity = 1
        }
      } else liveRoll.current = null
      const blending = compositeOpacity > 0 ? "true" : "false"
      if (screen.dataset.sourceBlend !== blending) screen.dataset.sourceBlend = blending
      set("composite-opacity", number(compositeOpacity))

      // Same canvas-sized tracking and half-resolution, random-alpha static
      // as Mobius1's Pen. Refresh at the configurable cadence, 60 Hz default.
      const tick = reduced ? 0 : Math.floor(now / (1000 / settings["vcr.noiseFps"]))
      const resized = size(trackingCanvas, w, h)
      const snowResized = size(snowCanvas, Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)))
      if (snowResized) { snowPixels = null; snowDrawn = false }
      if (tick !== lastNoise || resized || snowResized || (p.snow > 0 && !snowDrawn) || trackingAge !== Math.round(p.age) || trackingPosition !== Math.round(p.tracking)) {
        lastNoise = tick
        trackingAge = Math.round(p.age); trackingPosition = Math.round(p.tracking)
        if (trackingCtx && p.opacity > 0) trackingFrame(trackingCtx, p.tracking, p.age)
        // Prepare the snow backing store while idle as well, to avoid the
        // first-ever switch allocating a visible but unpainted gray canvas.
        if (snowCtx && (p.snow > 0 || (!snowDrawn && enabled && settings["vcr.switch.snow"]))) {
          if (!snowPixels) snowPixels = snowCtx.createImageData(snowCanvas.width, snowCanvas.height)
          snowFrame(snowPixels)
          snowCtx.putImageData(snowPixels, 0, 0)
          snowDrawn = true
        }
      }
      set("snow", snowDrawn ? number(p.snow) : 0)
      const moving = elapsed < 1 || mode === "switch" || !!mix.current || (!reduced && (p.roll > 0 || p.wobble > 0))
      const noise = enabled && !reduced && (p.opacity > 0 || p.snow > 0)
      if (moving || (noise && settings["vcr.noiseFps"] >= 60)) raf = requestAnimationFrame(paint)
      else if (noise) timer = window.setTimeout(() => { raf = requestAnimationFrame(paint) }, 1000 / settings["vcr.noiseFps"])
    }
    paint(start)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [settings, mode, reduced, capture, mix])

  return <div ref={layer} data-part="vcr-overlay" aria-hidden="true">
    <canvas ref={composite} data-part="source-composite" />
    <canvas ref={tracking} data-part="vcr-tracking" />
    <canvas ref={snow} data-part="vcr-snow" />
    <div data-part="vcr-scanlines" />
    <div data-part="vcr-vignette" />
  </div>
}

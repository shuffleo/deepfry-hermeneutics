import { useEffect, useSyncExternalStore, type RefObject } from "react"
import { stageInput } from "@/engine/engine"
import type { Player } from "@/engine/player"
import {
  doubleTapTarget,
  isDoubleTap,
  lift,
  motionAt,
  moveTo,
  press,
  release,
  touchStart,
  tween,
  velocityOf,
  viewOf,
  type Finger,
  type Motion,
  type Sample,
  type Size,
  type Tap,
  type Touch,
  type ZoomConfig,
} from "@/engine/stage/view2d"
import { FIT, stageToFrame, type Point, type View2D } from "@/model/geometry"
import type { Settings } from "@/settings/registry"
import { settingsStore, type SettingsStore } from "@/settings/store"
import { useEditor } from "./context"

export type StageTap = { target: EventTarget | null; x: number; y: number }

// The stage's touch zoom (ZM1 to ZM9) for one player: the view the stage and its overlays draw through, and the
// gestures that move it, on coarse pointers only.
export type StageView = {
  view(): View2D
  // Once per frame the view moved, before the stage draws it.
  subscribe(fn: () => void): () => void
  // A second finger landed and a pinch begins.
  onPinch(fn: () => void): () => void
  // A tap on the stage. A listener that returns true takes it, so it never counts toward a double tap.
  onTap(fn: (tap: StageTap) => boolean): () => void
  // Takes the region's touch pointers until the returned function hands them back and the view returns to fit.
  attach(region: HTMLElement): () => void
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"
// The samples kept for the release velocity: more than its window holds at 120 Hz.
const SAMPLES_MAX = 16

const configOf = (s: Readonly<Settings>): ZoomConfig => ({
  max: s["zoom.max"],
  rubber: s["zoom.rubber"],
  decel: s["zoom.decel"],
  doubleTap: s["zoom.doubleTap"],
})

const midpoint = (fs: readonly Finger[]): Point => ({
  x: fs.reduce((s, f) => s + f.x, 0) / fs.length,
  y: fs.reduce((s, f) => s + f.y, 0) / fs.length,
})

export function createStageView(player: Player, settings: SettingsStore = settingsStore()): StageView {
  let view: View2D = FIT
  const listeners = new Set<() => void>()
  const pinches = new Set<() => void>()
  const taps = new Set<(tap: StageTap) => boolean>()
  let notifyFrame = 0
  let motionFrame = 0

  const notify = () => {
    notifyFrame = 0
    for (const fn of listeners) fn()
  }
  const set = (next: View2D) => {
    if (next.scale === view.scale && next.x === view.x && next.y === view.y) return
    view = next
    // Asked for before the stage's own frame, so what the listeners move draws with this view.
    notifyFrame ||= requestAnimationFrame(notify)
    stageInput(player, { view })
  }

  const stop = () => {
    cancelAnimationFrame(motionFrame)
    motionFrame = 0
  }
  const animate = (m: Motion) => {
    stop()
    const start = performance.now()
    const tick = (now: number) => {
      const s = motionAt(m, Math.max(0, now - start))
      set(s.view)
      motionFrame = s.done ? 0 : requestAnimationFrame(tick)
    }
    motionFrame = requestAnimationFrame(tick)
  }

  const attach = (region: HTMLElement) => {
    let touch: Touch | null = null
    let samples: Sample[] = []
    // Where the fingers were as of the last move, which a release springs about: fingers that lift one after another
    // spring back about the pinch's centre, not the last finger up.
    let focus: Point | null = null
    // The finger that may yet be a tap, and the tap before it.
    let pressed: { id: number; x: number; y: number; at: number; target: EventTarget | null } | null = null
    let lastTap: Tap | null = null

    // Fingers stand in CSS px from the drawn frame's top left, measured as each finger lands, as a raised sheet can
    // shrink it between gestures; moves reuse it rather than force a layout each.
    let rect: DOMRect | null = null
    const measure = () => (rect = (region.querySelector("[data-part=stage-canvas]") ?? region).getBoundingClientRect())
    const frameOf = () => rect ?? measure()
    const fingerOf = (e: PointerEvent, rect: DOMRect): Finger => ({ id: e.pointerId, x: e.clientX - rect.left, y: e.clientY - rect.top })
    const sizeOf = (rect: DOMRect): Size => ({ w: rect.width || 1, h: rect.height || 1 })
    const tracked = (e: PointerEvent) => !!touch?.fingers.some((f) => f.id === e.pointerId)

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return
      const s = settings.get()
      const cfg = configOf(s)
      const rect = measure()
      const size = sizeOf(rect)
      // A finger catches whatever motion the view is in, where it stands.
      stop()
      touch ??= touchStart(view, size, cfg)
      const before = touch.fingers.length
      const f = fingerOf(e, rect)
      touch = press(touch, f, size, cfg)
      if (touch.fingers.length === before) return
      if (!before) stageInput(player, { touching: true })
      try {
        region.setPointerCapture(e.pointerId)
      } catch {
        // A pointer the browser does not know, like a synthetic one, has nothing to capture.
      }
      samples = []
      focus = midpoint(touch.fingers)
      if (touch.fingers.length === 2) {
        pressed = null
        lastTap = null
        for (const fn of pinches) fn()
      } else pressed = { id: e.pointerId, x: f.x, y: f.y, at: e.timeStamp, target: e.target }
    }

    const onMove = (e: PointerEvent) => {
      if (!touch || !tracked(e)) return
      const cfg = configOf(settings.get())
      const rect = frameOf()
      const size = sizeOf(rect)
      const f = fingerOf(e, rect)
      if (pressed?.id === e.pointerId && Math.hypot(f.x - pressed.x, f.y - pressed.y) > settings.get()["zoom.doubleTapSlopPx"]) pressed = null
      touch = moveTo(touch, [f], size, cfg)
      focus = midpoint(touch.fingers)
      samples.push({ t: e.timeStamp, ...focus })
      if (samples.length > SAMPLES_MAX) samples.shift()
      set(viewOf(touch, size, cfg))
    }

    const onUp = (e: PointerEvent) => {
      if (!touch || !tracked(e)) return
      const s = settings.get()
      const cfg = configOf(s)
      const rect = frameOf()
      const size = sizeOf(rect)
      const f = fingerOf(e, rect)
      const velocity = velocityOf(samples, e.timeStamp)
      const tap =
        e.type === "pointerup" &&
        pressed?.id === e.pointerId &&
        e.timeStamp - pressed.at <= s["zoom.doubleTapMs"] &&
        Math.hypot(f.x - pressed.x, f.y - pressed.y) <= s["zoom.doubleTapSlopPx"]
          ? pressed
          : null
      pressed = null
      samples = []
      touch = lift(touch, e.pointerId, size, cfg)
      try {
        region.releasePointerCapture(e.pointerId)
      } catch {
        // Already released, or never captured.
      }
      if (touch.fingers.length) return
      touch = null
      stageInput(player, { touching: false })
      const at = focus
      focus = null
      if (tap) {
        const spot = { x: tap.x, y: tap.y }
        if ([...taps].some((fn) => fn({ target: tap.target, ...spot }))) lastTap = null
        else if (isDoubleTap(lastTap, { at: tap.at, ...spot }, { ms: s["zoom.doubleTapMs"], slopPx: s["zoom.doubleTapSlopPx"] })) {
          lastTap = null
          doubleTap(spot, size, s)
          return
        } else lastTap = { at: e.timeStamp, ...spot }
      }
      const m = release(view, tap ? { x: 0, y: 0 } : velocity, at, size, cfg)
      if (m) animate(m)
    }

    // ZM3: zoom in to the tap, or back to fit. Under reduced motion the view jumps there.
    const doubleTap = (at: Point, size: Size, s: Readonly<Settings>) => {
      const to = doubleTapTarget(view, at, size, configOf(s))
      if (matchMedia(REDUCED_MOTION).matches) return set(to)
      const focus = stageToFrame(at, { x: 0, y: 0, w: size.w, h: size.h }, view)
      animate(tween(view, to, focus, s["zoom.animMs"], s["zoom.ease"]))
    }

    region.addEventListener("pointerdown", onDown)
    region.addEventListener("pointermove", onMove)
    region.addEventListener("pointerup", onUp)
    region.addEventListener("pointercancel", onUp)
    return () => {
      region.removeEventListener("pointerdown", onDown)
      region.removeEventListener("pointermove", onMove)
      region.removeEventListener("pointerup", onUp)
      region.removeEventListener("pointercancel", onUp)
      stop()
      if (touch) stageInput(player, { touching: false })
      set(FIT)
    }
  }

  return {
    view: () => view,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    onPinch(fn) {
      pinches.add(fn)
      return () => pinches.delete(fn)
    },
    onTap(fn) {
      taps.add(fn)
      return () => taps.delete(fn)
    },
    attach,
  }
}

const views = new WeakMap<Player, StageView>()

// The editor's one stage view, shared by the gestures, the engine, the boxes and the loupe.
export function stageViewOf(player: Player): StageView {
  let v = views.get(player)
  if (!v) {
    v = createStageView(player)
    views.set(player, v)
  }
  return v
}

export function useStageView(): View2D {
  const { player } = useEditor()
  const v = stageViewOf(player)
  return useSyncExternalStore(v.subscribe, v.view, v.view)
}

// ZM1: on coarse pointers the stage region takes its touch pointers for the zoom; fine pointers keep it at fit.
export function useStageGestures(region: RefObject<HTMLElement | null>) {
  const { player, arrangement } = useEditor()
  const coarse = arrangement.pointer === "coarse"
  useEffect(() => {
    if (!coarse || !region.current) return
    return stageViewOf(player).attach(region.current)
  }, [player, coarse, region])
}

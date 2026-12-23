import { gsap } from "gsap"
import { useSyncExternalStore } from "react"
import { stageInput } from "@/engine/engine"
import type { Player } from "@/engine/player"
import { haptic } from "@/kit/lib/haptics"
import { cubicBezier } from "@/model/ease"
import { NO_CROP, frameToStage, stageCover, type Point, type View2D } from "@/model/geometry"
import { EASE_SETTLE, GLIDE_MS, loupe, type Loupe, type LoupeConfig, type LoupeEvent } from "@/model/loupe"
import type { Area, ViewManifest } from "@/model/types"
import { registry, type Settings } from "@/settings/registry"
import { settingsStore, type SettingsStore } from "@/settings/store"
import { useEditor } from "./context"
import type { Inspector } from "./analyzer/inspect"
import { stageViewOf } from "./StageGestures"

// What the stage draws and the DOM follows this frame: the loupe's spot in frame units, its scale-in and its fade.
export type Presented = { x: number; y: number; r: number; zoom: number; exp: number; scale: number; opacity: number }

export type LoupeController = {
  state(): Loupe
  send(e: LoupeEvent): void
  subscribe(fn: () => void): () => void
  // null once it has scaled or faded all the way out.
  presented(): Presented | null
  // Each frame the lens or the touch zoom under it moved.
  onFrame(fn: () => void): () => void
  // The touch zoom the lens is drawn through (ZM1).
  view(): View2D
  cover: Point
  // The loupe key and the loupe itself, for focus to move between them (LP9).
  refs: { key: HTMLElement | null; loupe: HTMLElement | null }
  // L asks for focus on the loupe; the loupe takes it once it has rendered.
  takeFocus(): boolean
  focusNext(): void
  // PN4's seam for the notes list: a note's area borrows the loupe, and clearing hands it back.
  note(id: string, area: Area): void
  clearNote(): void
}

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

export function pressLoupeKey({ refs }: LoupeController) {
  haptic("selection")
  if (!matchMedia(REDUCED_MOTION).matches) {
    refs.key?.animate?.([{ scale: "0.96" }, { scale: "1" }], { duration: 160, easing: "ease-out" })
  }
}

const settle = cubicBezier(EASE_SETTLE)
const UNIT = { x: 0, y: 0, w: 1, h: 1 }

const configOf = (s: Readonly<Settings>, manifest: ViewManifest): LoupeConfig => ({
  radius: s["loupe.radius"],
  radiusMin: registry["loupe.radius"].min,
  radiusMax: registry["loupe.radius"].max,
  zoom: s["loupe.zoom"],
  zoomMax: s["loupe.zoomMax"],
  exp: s["loupe.exp"],
  keyStep: s["loupe.keyStep"] / 100,
  keyStepShift: s["loupe.keyStepShift"] / 100,
  aspect: manifest.view.V_AspectW / manifest.view.V_AspectH,
})

// How an event reaches the screen: a click or a note glides there, a drag, a key or the wheel cuts straight to it.
const glides = (e: LoupeEvent) =>
  e.type === "SHOW_AT" || e.type === "NOTE_SHOW" || e.type === "NOTE_CLEAR" || e.type === "ESC"

export function createLoupe(
  player: Player,
  manifest: ViewManifest,
  settings: SettingsStore = settingsStore(),
): LoupeController {
  let state: Loupe = { tag: "hidden" }
  const pres: Presented = { x: 0.5, y: 0.5, r: 0, zoom: 1, exp: 1, scale: 0, opacity: 0 }
  let visible = false
  let wantFocus = false
  const listeners = new Set<() => void>()
  const frames = new Set<() => void>()
  const refs: LoupeController["refs"] = { key: null, loupe: null }
  const stage = stageViewOf(player)

  const frame = () => {
    stageInput(player, { lens: visible ? { ...pres } : null })
    for (const fn of frames) fn()
  }
  stage.subscribe(() => {
    if (visible) for (const fn of frames) fn()
  })

  // Where the scale and fade are heading, so a key or a drag mid scale-in does not start it over.
  let heading: "in" | "out" | null = null
  const tween = (vars: gsap.TweenVars) => gsap.to(pres, { overwrite: "auto", onUpdate: frame, ...vars })

  const present = (prev: Loupe, next: Loupe, e: LoupeEvent) => {
    const s = settings.get()
    const reduced = matchMedia(REDUCED_MOTION).matches
    const fadeS = s["a11y.reducedFadeMs"] / 1000
    if (next.tag === "shown") {
      const spot = { x: next.area.x, y: next.area.y, r: next.area.r, zoom: next.area.zoom, exp: next.exp }
      if (!visible || (pres.scale === 0 && pres.opacity === 0)) {
        gsap.killTweensOf(pres)
        heading = null
        Object.assign(pres, spot, reduced ? { scale: 1, opacity: 0 } : { scale: 0, opacity: 1 })
        visible = true
      } else if (glides(e) && !reduced) {
        tween({ ...spot, duration: GLIDE_MS / 1000, ease: settle })
      } else {
        gsap.killTweensOf(pres, "x,y,r,zoom,exp")
        Object.assign(pres, spot)
      }
      // LP2: in with the overshoot; under reduced motion it fades in at full size. Either way from where it is now.
      // A scale-out started this frame has not moved the scale yet, so heading, not the scale, says it is leaving.
      if (heading === "out" || (heading !== "in" && !(pres.scale === 1 && pres.opacity === 1))) {
        // Killed now rather than at the next tick, where a scale-out ending first would leave a shown loupe invisible.
        gsap.killTweensOf(pres, "scale,opacity")
        heading = "in"
        const arrive = () => {
          heading = null
        }
        if (reduced) tween({ opacity: 1, scale: 1, duration: fadeS, ease: "none", onComplete: arrive })
        else tween({ scale: 1, opacity: 1, duration: s["loupe.inMs"] / 1000, ease: `back.out(${s["loupe.overshoot"]})`, onComplete: arrive })
      }
    } else if (prev.tag === "shown" && visible) {
      gsap.killTweensOf(pres, "scale,opacity")
      heading = "out"
      const gone = () => {
        heading = null
        visible = false
        frame()
      }
      if (reduced) tween({ opacity: 0, duration: fadeS, ease: "none", onComplete: gone })
      else tween({ scale: 0, duration: s["loupe.outMs"] / 1000, ease: settle, onComplete: gone })
    }
    frame()
  }

  const send = (e: LoupeEvent) => {
    const prev = state
    const next = loupe(prev, e, configOf(settings.get(), manifest))
    if (next === prev) return
    state = next
    present(prev, next, e)
    // Focus never stays on a loupe that is going away.
    if (next.tag === "hidden" && refs.loupe && document.activeElement === refs.loupe) refs.key?.focus()
    for (const fn of listeners) fn()
  }

  // LP11: with `loupe.persist` off, the user's loupe goes when the playhead moves, along with any note it is lent to,
  // whose inspection the move ends.
  player.onTransport((t) => {
    if (settings.get()["loupe.persist"] || state.tag !== "shown") return
    if (t.type === "play" || t.type === "seek" || t.type === "scrub-start") send({ type: "HIDE" })
  })

  return {
    state: () => state,
    send,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    presented: () => (visible ? pres : null),
    onFrame(fn) {
      frames.add(fn)
      return () => frames.delete(fn)
    },
    view: stage.view,
    cover: stageCover(manifest.view),
    refs,
    takeFocus() {
      const take = wantFocus
      wantFocus = false
      return take
    },
    focusNext() {
      wantFocus = true
      if (refs.loupe && state.tag === "shown") refs.loupe.focus()
    },
    note: (id, area) => send({ type: "NOTE_SHOW", note: id, area }),
    clearNote: () => send({ type: "NOTE_CLEAR" }),
  }
}

const loupes = new WeakMap<Player, LoupeController>()

// PN4: a note's area borrows the loupe once the inspector shows it, and the two clear together: the loupe hands back
// when the inspection ends, and the inspection ends when the loupe stops showing the note.
export function followInspector(loupe: LoupeController, inspector: Inspector): () => void {
  const lentTo = () => {
    const s = loupe.state()
    return s.tag === "shown" && s.by !== "user" ? s.by.note : null
  }
  const fromInspector = () => {
    const shown = inspector.shownNote()
    if (shown) {
      if (lentTo() !== shown.id) loupe.note(shown.id, shown.area)
    } else if (lentTo() !== null) loupe.clearNote()
  }
  const fromLoupe = () => {
    const shown = inspector.shownNote()
    if (shown && lentTo() !== shown.id) inspector.escape()
  }
  fromInspector()
  const offInspector = inspector.subscribe(fromInspector)
  const offLoupe = loupe.subscribe(fromLoupe)
  return () => {
    offInspector()
    offLoupe()
  }
}

// The editor's one loupe, shared by the key, the shortcut, the stage overlays and the notes list.
export function loupeOf(player: Player, manifest: ViewManifest): LoupeController {
  let l = loupes.get(player)
  if (!l) {
    l = createLoupe(player, manifest)
    loupes.set(player, l)
  }
  return l
}

export function useLoupeController(): LoupeController {
  const { player, manifest } = useEditor()
  return loupeOf(player, manifest)
}

// Renders again only when the selected value changes, so a drag or a key held down does not render on every move.
export function useLoupeState<T extends string | number | boolean | null>(
  controller: LoupeController,
  select: (s: Loupe) => T,
): T {
  const read = () => select(controller.state())
  return useSyncExternalStore(controller.subscribe, read, read)
}

const ZOOM_FORMAT = new Intl.NumberFormat("en", { maximumFractionDigits: 1 })
export const zoomText = (zoom: number) => ZOOM_FORMAT.format(zoom)

export const loupeName = ({ area }: Extract<Loupe, { tag: "shown" }>) =>
  `Magnifier at ${Math.round(area.x * 100)}% across, ${Math.round(area.y * 100)}% down, ${zoomText(area.zoom)} times`

// Whether anything of the loupe is on screen, scaling out included.
export function useLoupeVisible(controller: LoupeController): boolean {
  const read = () => controller.presented() !== null
  return useSyncExternalStore(controller.onFrame, read, read)
}

// Where the lens's centre stands on the image, as shares of its size, through the touch zoom `view`.
export const lensAt = (p: Point, view: View2D, cover = NO_CROP): Point => frameToStage(p, UNIT, view, cover)

// The DOM that follows the lens: `spot` spans the image and moves its top left corner to the lens's centre by a share
// of its own size, and `ring` sits centred there at the rim's full size for `r`, scaled with the lens. Both only
// translate and scale, so following the lens never lays out.
export function placeLoupe(spot: HTMLElement, ring: HTMLElement, p: Presented, r: number, view: View2D, cover = NO_CROP) {
  const at = lensAt(p, view, cover)
  spot.style.translate = `${at.x * 100}% ${at.y * 100}%`
  ring.style.scale = String(p.scale * (r > 0 ? p.r / r : 1))
  ring.style.opacity = String(p.opacity)
}

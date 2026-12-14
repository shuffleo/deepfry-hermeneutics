import gsap from "gsap"
import { Flip } from "gsap/Flip"

gsap.registerPlugin(Flip)

export type MorphOptions = {
  surface: HTMLElement
  key: HTMLElement
  openMs: number
  fadeMs: number
  overshoot: number
  ease: gsap.EaseFunction
}

export function canMorph(surface: HTMLElement, key: HTMLElement) {
  const box = key.getBoundingClientRect()
  return key.isConnected && box.width > 0 && box.height > 0 && surface.offsetWidth > 0 && surface.offsetHeight > 0
}

// DL7, after motion-primitives' morphing-dialog, rebuilt on GSAP Flip. The kit surface, its content hidden, is the
// plain layer: it shows over the About key in the key's box and grows into its own with DL7's overshoot, and the
// content fades in once it has landed. Played backwards, the close shrinks it into the key and hides it there.
// Returns the time the content starts to fade in.
export function morphIn(tl: gsap.core.Timeline, { surface, key, openMs, fadeMs, overshoot, ease }: MorphOptions) {
  const open = openMs / 1000
  const fade = Math.min(fadeMs, openMs / 2) / 1000
  const content = [...surface.children]
  gsap.set(surface, { x: 0, y: 0, scaleX: 1, scaleY: 1, transformOrigin: "50% 50%" })
  const inKey = Flip.fit(surface, key, { scale: true, getVars: true }) as Flip.FitReturnVars
  tl.fromTo(
    surface,
    { x: inKey.x, y: inKey.y, scaleX: inKey.scaleX, scaleY: inKey.scaleY },
    { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: open, ease: `back.out(${overshoot})` },
    0,
  )
  tl.fromTo(surface, { opacity: 0 }, { opacity: 1, duration: fade, ease }, 0)
  tl.fromTo(content, { opacity: 0 }, { opacity: 1, duration: fade, ease }, open - fade)
  return open - fade
}

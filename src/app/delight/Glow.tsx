/* Based on GlowEffect from motion-primitives (MIT, © 2024 ibelick, https://github.com/ibelick/motion-primitives at
   120f64f): a gradient under a static blur behind a control, breathing by opacity and scale. GSAP drives it here,
   and its rotate mode turns the layer rather than the gradient, so neither the gradient nor the blur repaints. */
import { useLayoutEffect, useRef } from "react"
import type { Motion } from "@/motion/gsap"

export type GlowProps = {
  motion: Motion | null
  // Breathing while the control is ready; hidden otherwise.
  on: boolean
  // DL2: the gradient, or the plain ring when off.
  gradient: boolean
  mode: "breathe" | "rotate"
  blurPx: number
  breathMs: number
  max: number
  still: boolean
}

// motion-primitives' breathe scale.
const BREATH_SCALE = 1.05

export function Glow({ motion, on, gradient, mode, blurPx, breathMs, max, still }: GlowProps) {
  const layer = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = layer.current
    if (!el || !motion) return
    const { gsap } = motion
    if (!on) {
      gsap.set(el, { opacity: 0, scale: 1, rotation: 0 })
      return
    }
    if (still) {
      gsap.set(el, { opacity: max, scale: 1, rotation: 0 })
      return
    }
    const tween =
      gradient && mode === "rotate"
        ? gsap.fromTo(el, { opacity: max, rotation: 0 }, { rotation: 360, duration: breathMs / 1000, ease: "none", repeat: -1 })
        : gsap.fromTo(el, { opacity: 0, scale: 1 }, { opacity: max, scale: BREATH_SCALE, duration: breathMs / 2000, ease: "sine.inOut", repeat: -1, yoyo: true })
    return () => {
      tween.kill()
    }
  }, [motion, on, gradient, mode, breathMs, max, still])
  return (
    <span
      ref={layer}
      aria-hidden
      data-part="glow"
      data-glow={gradient ? "gradient" : "ring"}
      data-breathing={on ? "" : undefined}
      className="pointer-events-none absolute -inset-1 rounded-full"
      style={
        gradient
          ? { backgroundImage: "var(--glow)", filter: `blur(${blurPx}px)`, opacity: 0, willChange: "transform, opacity" }
          : { border: "2px solid var(--ring)", opacity: 0, willChange: "transform, opacity" }
      }
    />
  )
}

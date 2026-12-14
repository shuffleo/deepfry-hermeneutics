/* Based on BlurFade from Magic UI (MIT, © Magic UI, https://github.com/magicuidesign/magicui at 56da040): content
   fades in as it rises a few pixels into place, 40 ms after it is asked to, on Motion's easeOut. Its blur is left out,
   since nothing here animates a filter, and GSAP drives the rest. */
import { useLayoutEffect, useRef, useState, type ComponentProps } from "react"
import { cubicBezier } from "@/model/ease"
import type { Motion } from "@/motion/gsap"

// Motion's easeOut, which BlurFade runs on.
const EASE_OUT = cubicBezier([0, 0, 0.58, 1])
const DELAY_S = 0.04

type Props = ComponentProps<"span"> & {
  show: boolean
  motion: Motion | null
  ms: number
  risePx: number
  // Reduced motion (AX1): the fade without the rise.
  still: boolean
}

export function BlurFade({ show, motion, ms, risePx, still, children, ...rest }: Props) {
  const el = useRef<HTMLSpanElement>(null)
  // Hidden from the first frame, and never re-rendered, so React never writes over the opacity GSAP takes it to.
  const [hidden] = useState(() => (show ? undefined : { opacity: 0 }))
  const timing = useRef({ ms, risePx, still })
  useLayoutEffect(() => {
    timing.current = { ms, risePx, still }
  })
  useLayoutEffect(() => {
    const node = el.current
    if (!node) return
    if (!motion) {
      node.style.opacity = show ? "1" : "0"
      return
    }
    const { gsap } = motion
    if (!show) {
      gsap.set(node, { opacity: 0, y: 0 })
      return
    }
    const t = timing.current
    const tween = gsap.fromTo(
      node,
      { opacity: 0, y: t.still ? 0 : t.risePx },
      { opacity: 1, y: 0, duration: t.ms / 1000, delay: DELAY_S, ease: EASE_OUT, clearProps: "transform" },
    )
    return () => {
      tween.kill()
    }
  }, [show, motion])
  return (
    <span ref={el} style={hidden} {...rest}>
      {children}
    </span>
  )
}

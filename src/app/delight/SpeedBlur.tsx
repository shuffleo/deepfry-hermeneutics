/* Based on VelocityScroll from Magic UI's scroll-based-velocity (MIT, © Magic UI, https://github.com/magicuidesign/magicui
   at 56da040), whose rows run faster with the page's scroll velocity, read through a spring (damping 50, stiffness
   400). Here the thread's own speed, read through the same spring, fades in a copy of each image smeared down its
   length and stretches and leans the thread and the composer (IN21). Each smear is drawn once, 8 pixels tall, and the
   browser stretches it: nothing animates a filter. */
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react"
import type { Motion } from "@/motion/gsap"
import { GLIDE, glideStep, scrollCap, smearOf, speedOf, warpOf, type Glide, type SpeedConfig } from "@/motion/speed"
import { stepSpring, type SpringConfig, type SpringState } from "@/motion/spring"

export const VELOCITY_SPRING: SpringConfig = { damping: 50, stiffness: 400 }
const SMEAR = { w: 96, h: 8, via: 64 }

// A still copy of `src` smeared top to bottom, over the reply, hidden until the speed run shows it.
export function Smear({ src }: { src: HTMLImageElement }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = canvas.current
    if (!c) return
    let live = true
    const draw = () => {
      const ctx = c.getContext("2d")
      const via = document.createElement("canvas")
      via.width = SMEAR.w
      via.height = SMEAR.via
      const v = via.getContext("2d")
      if (!live || !ctx || !v || !src.naturalWidth) return
      // Down in two steps, so every browser averages whole columns rather than sampling a few rows of them.
      v.imageSmoothingQuality = "high"
      v.drawImage(src, 0, 0, SMEAR.w, SMEAR.via)
      ctx.imageSmoothingQuality = "high"
      ctx.drawImage(via, 0, 0, SMEAR.w, SMEAR.h)
    }
    if (src.complete) draw()
    else void src.decode().then(draw, () => {})
    return () => {
      live = false
    }
  }, [src])
  return (
    <canvas
      ref={canvas}
      width={SMEAR.w}
      height={SMEAR.h}
      aria-hidden
      data-layer="smear"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  )
}

export type SpeedRunConfig = SpeedConfig & { stretchMax: number; leanMax: number; scrollSpeed: number; blur: number }

type Args = {
  motion: Motion | null
  // DL12, and off under reduced motion and through the rounds sent by hand.
  on: boolean
  config: SpeedRunConfig
  content: RefObject<HTMLElement | null>
  warped: readonly RefObject<HTMLElement | null>[]
  // The thread's offset with `round`'s turn where the newest rests, not held to the bottom; and the bottom.
  offsetAt: (round: number) => number
  bottom: () => number
  newest: () => number
  // Rounds a second at which the auto rounds send, 0 once they stop.
  pace: () => number
}

export type SpeedRun = {
  // Runs the thread to `round`'s turn from where it shows now. False when the speed is off or `round` comes before
  // IN21's, for the caller to move it.
  glideTo(round: number): boolean
  gliding(): boolean
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

// The smears that show: the newest turns'. Their opacity is written on each one, since a custom property on the thread
// would restyle all of its turns every frame.
const SHOWN = '[data-part="turn"]:nth-last-child(-n + 3)'

function yAt(a: Args, at: number) {
  const r = Math.floor(at)
  const f = at - r
  const y = a.offsetAt(r)
  return Math.min(a.bottom(), f === 0 ? y : y + (a.offsetAt(r + 1) - y) * f)
}

// IN21 on GSAP's ticker. Through the auto rounds the thread runs from turn to turn at up to GLIDE_TURNS_PER_S instead
// of stepping, and whole turns it cannot keep up with go by at once. Its speed in turns a second, skips aside, sets
// how far the newest images smear; that and the rounds' pace set how far the thread and the composer stretch and lean.
export function useSpeedRun(a: Args): SpeedRun {
  const io = useRef(a)
  useLayoutEffect(() => {
    io.current = a
  })
  const glide = useRef<{ g: Glide; target: number } | null>(null)
  const { motion, on } = a
  useEffect(() => {
    if (!motion || !on) return
    const { gsap } = motion
    let smear: SpringState = { x: 0, v: 0 }
    let warp: SpringState = { x: 0, v: 0 }
    const written = { warp: 0 }
    const smears = new Map<HTMLElement, { image: HTMLElement | null; value: string }>()
    let turns = 0
    let shown: HTMLElement[] = []
    const tick = (_time: number, deltaMs: number) => {
      const x = io.current
      const box = x.content.current
      if (!box || deltaMs <= 0) return
      const round = x.newest()
      let v = 0
      const gl = glide.current
      if (gl) {
        const before = gl.g.at
        const step = glideStep(gl.g, gl.target, deltaMs, { ...GLIDE, cap: scrollCap(x.pace(), x.config.scrollSpeed) })
        gl.g = step.glide
        gsap.set(box, { y: -yAt(x, gl.g.at) })
        v = ((gl.g.at - before - step.skipped) * 1000) / deltaMs
        if (gl.g.at >= gl.target) glide.current = null
      }
      smear = stepSpring(smear, smearOf(v, x.config), deltaMs, VELOCITY_SPRING)
      warp = stepSpring(warp, speedOf(round, v, x.config), deltaMs, VELOCITY_SPRING)
      const s = (clamp01(smear.x) * x.config.blur).toFixed(2)
      if (turns !== round) {
        turns = round
        shown = [...box.querySelectorAll<HTMLElement>(SHOWN)]
        for (const [el, { image }] of smears) {
          if (shown.includes(el)) continue
          el.style.removeProperty("--intro-text-blur")
          if (image) image.style.opacity = ""
          smears.delete(el)
        }
      }
      for (const el of shown) {
        const previous = smears.get(el)
        if (previous?.value === s || (!previous && s === "0.00")) continue
        const image = previous?.image ?? el.querySelector<HTMLElement>('[data-layer="smear"]')
        if (image) image.style.opacity = s === "0.00" ? "" : s
        if (s === "0.00") el.style.removeProperty("--intro-text-blur")
        else el.style.setProperty("--intro-text-blur", `blur(${(Number(s) * 2).toFixed(2)}px)`)
        smears.set(el, { image, value: s })
      }
      const w = clamp01(warp.x)
      if (Math.abs(w - written.warp) > 0.002 || (w === 0 && written.warp !== 0)) {
        written.warp = w
        const { scaleY, skewY } = warpOf(w, x.config)
        for (const r of x.warped) if (r.current) gsap.set(r.current, { scaleY, skewY, transformOrigin: "50% 50%" })
      }
    }
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      glide.current = null
      const x = io.current
      for (const [el, { image }] of smears) {
        el.style.removeProperty("--intro-text-blur")
        if (image) image.style.opacity = ""
      }
      for (const r of x.warped) if (r.current) gsap.set(r.current, { clearProps: "transform,transformOrigin" })
    }
  }, [motion, on])

  return {
    glideTo(round) {
      const x = io.current
      if (!x.on || !x.motion || round < x.config.from) return false
      if (glide.current) glide.current.target = round
      else glide.current = { g: { at: round - 1, speed: 0 }, target: round }
      return true
    },
    gliding: () => glide.current !== null,
  }
}

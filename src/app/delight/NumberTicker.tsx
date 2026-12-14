/* Based on NumberTicker from Magic UI (MIT, © Magic UI, https://github.com/magicuidesign/magicui at 56da040), whose
   value runs to each new number on a spring and shows in tabular figures, drawn as motion-primitives' SlidingNumber
   (MIT, © 2024 ibelick, https://github.com/ibelick/motion-primitives at 120f64f): each digit is a column of 0 to 9
   that rolls up to the spring's value like an odometer. GSAP's ticker steps the spring and writes each column's
   transform, so React renders the columns once. */
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import type { Motion } from "@/motion/gsap"
import { stepSpring, type SpringConfig, type SpringState } from "@/motion/spring"

// 0 to 9, then 0 again, so 9 rolls up into 0.
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]

// Where each column stands for `value`, most significant first, from 0 to 10 digits down its strip. A column rolls
// to its next digit only while every column to its right rolls from 9 to 0.
export function odometer(value: number, places: number): number[] {
  const out: number[] = []
  for (let k = places - 1; k >= 0; k--) {
    const unit = 10 ** k
    const whole = Math.floor(value / unit)
    const below = value - whole * unit
    out.push((whole % 10) + (k === 0 ? below : Math.max(0, below - (unit - 1))))
  }
  return out
}

const shift = (pos: number) => `translateY(${(-pos * 100) / DIGITS.length}%)`
export const padded = (n: number, places: number) => String(Math.max(0, Math.round(n))).padStart(places, "0")

type Props = {
  value: number
  places?: number
  motion: Motion | null
  spring: SpringConfig
  // DL9, and off under reduced motion: the number changes in place.
  roll: boolean
  className?: string
}

export function NumberTicker({ value, places = 2, motion, spring, roll, className }: Props) {
  const columns = useRef<(HTMLSpanElement | null)[]>([])
  const state = useRef<SpringState>({ x: value, v: 0 })
  const target = useRef(value)
  const config = useRef(spring)
  useLayoutEffect(() => {
    config.current = spring
  })
  // Each column's first place, fixed at mount, so React never writes over the transforms GSAP's ticker sets.
  const [first] = useState(() => odometer(value, places).map((pos): CSSProperties => ({ transform: shift(pos) })))
  useLayoutEffect(() => {
    target.current = value
    const write = (x: number) =>
      odometer(x, places).forEach((pos, i) => {
        const el = columns.current[i]
        if (el) el.style.transform = shift(pos)
      })
    if (!roll || !motion) {
      state.current = { x: value, v: 0 }
      write(value)
      return
    }
    const { gsap } = motion
    const tick = (_time: number, deltaMs: number) => {
      state.current = stepSpring(state.current, target.current, deltaMs, config.current)
      write(state.current.x)
      if (state.current.x === target.current && state.current.v === 0) gsap.ticker.remove(tick)
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [value, roll, motion, places])

  if (!roll) return <span className={`tabular-nums ${className ?? ""}`}>{padded(value, places)}</span>
  return (
    <span className={`inline-flex tabular-nums ${className ?? ""}`}>
      {first.map((style, i) => (
        <span key={i} className="relative inline-block h-[1lh] overflow-hidden">
          <span
            ref={(el) => {
              columns.current[i] = el
            }}
            data-column={i}
            className="flex flex-col"
            style={style}
          >
            {DIGITS.map((d, j) => (
              <span key={j} className="block h-[1lh]">
                {d}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  )
}

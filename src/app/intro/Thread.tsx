import { useLayoutEffect, useRef } from "react"
import { enterRow } from "@/app/delight/AnimatedRow"
import { cubicBezier } from "@/model/ease"
import { EASE_SETTLE } from "@/model/loupe"
import type { Frame } from "@/model/types"
import type { Motion } from "@/motion/gsap"
import { Bubble } from "./Bubble"
import { FastReply, Reveal } from "./Reveal"
import { scrollProgress, scrollVelocity } from "./scroll"

export type Turn = { frame: Frame; state: "sending" | "developing" | "done" | "fast" }

type Props = {
  turns: Turn[]
  aspect: string
  motion: Motion | null
  still: boolean
  manual: boolean
  rolling: boolean
  finalReveal: boolean
  restAtEnd: boolean
  roll: { ms: number; count: number; blur: number }
  active: boolean
  reveal: { ms: number; blurPx: number; fadeMs: number }
  loaderMs: number
  thinkMs: number
  shimmer: boolean
  send: { ms: number; rows: boolean; rowScale: number; rowMs: number }
  sentFrom: DOMRect | null
  onSent: () => void
  onRoll: (progress: number) => void
  onScrolled: () => void
  onDeveloped: () => void
  onPreview?: () => void
}

const SETTLE = cubicBezier(EASE_SETTLE)

export function Thread(p: Props) {
  const { turns, aspect, motion, still, manual, rolling, active, reveal } = p
  const viewport = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const veil = useRef<HTMLDivElement>(null)
  const latest = turns.at(-1)
  const sending = latest?.state === "sending" ? latest.frame.F_Round : null
  const calls = useRef(p)
  useLayoutEffect(() => {
    calls.current = p
  })
  useLayoutEffect(() => {
    const view = viewport.current
    if (p.restAtEnd && view) view.scrollTop = view.scrollHeight
  }, [p.restAtEnd, latest?.frame.F_Round])

  // Each individually animated send takes the prompt from the composer into the thread.
  useLayoutEffect(() => {
    const view = viewport.current
    const box = content.current
    const turn = box?.lastElementChild
    const bubble = turn?.querySelector<HTMLElement>('[data-part="bubble"]')
    const row = turn?.querySelector<HTMLElement>('[data-part="reply-row"]')
    if (!active || sending === null || !motion || !view || !box || !(turn instanceof HTMLElement) || !bubble || !row) return
    const target = Math.min(view.scrollHeight - view.clientHeight, turn.offsetTop - (box.firstElementChild as HTMLElement).offsetTop)
    if (still) {
      view.scrollTop = target
      calls.current.onSent()
      return
    }
    const { gsap } = motion
    const fill = bubble.querySelector('[data-layer="fill"]')
    const rect = bubble.getBoundingClientRect()
    const pad = getComputedStyle(bubble)
    const x = rect.left + parseFloat(pad.paddingLeft)
    const y = rect.top + parseFloat(pad.paddingTop)
    const from = calls.current.sentFrom
    const s = calls.current.send
    const tl = gsap.timeline({
      onComplete: () => calls.current.onSent(),
      defaults: { duration: s.ms / 1000, ease: SETTLE },
    })
    tl.to(view, { scrollTop: target }, 0)
    if (s.rows) {
      if (from) tl.fromTo(bubble, { x: from.left - x, y: from.top - y }, { x: 0, y: 0 }, 0)
      if (fill) tl.fromTo(fill, { opacity: 0 }, { opacity: 1 }, 0)
      enterRow(tl, row, { scale: s.rowScale, ms: Math.min(s.rowMs, s.ms) }, SETTLE, 0)
    }
    return () => { tl.kill() }
  }, [sending, still, motion, active])

  useLayoutEffect(() => {
    const view = viewport.current
    if (!active || !p.finalReveal || !view) return
    const end = view.scrollHeight - view.clientHeight
    if (end - view.scrollTop <= 2) return
    if (still || !motion) {
      view.scrollTop = end
      return
    }
    const settle = motion.gsap.to(view, { scrollTop: end, duration: 0.24, ease: SETTLE })
    return () => { settle.kill() }
  }, [p.finalReveal, active, still, motion])

  // A single eased pass across the ready-made turns; no work is timed per message.
  useLayoutEffect(() => {
    const view = viewport.current
    const box = content.current
    const shade = veil.current
    if (!active || !rolling || !view || !box || !motion || !shade) return
    if (still) {
      view.scrollTop = view.scrollHeight
      calls.current.onScrolled()
      return
    }
    const { ms, count, blur } = calls.current.roll
    const position = { t: 0 }
    const start = view.scrollTop
    let end = view.scrollHeight - view.clientHeight
    const resize = new ResizeObserver(() => { end = view.scrollHeight - view.clientHeight })
    resize.observe(view)
    resize.observe(box)
    const roll = motion.gsap.to(position, {
      t: 1,
      duration: ms / 1000,
      ease: "none",
      onUpdate: () => {
        const speed = scrollVelocity(position.t, count, ms)
        const blend = Math.min(1, Math.max(0, (speed - 0.75) / 1.25))
        const progress = scrollProgress(position.t)
        view.scrollTop = start + (end - start) * progress
        calls.current.onRoll(progress)
        view.toggleAttribute("data-speed-blur", blur > 0 && speed > 1)
        // Blend toward a steady field at speed, even when the optional blur is off.
        shade.style.opacity = String(blend)
      },
      onComplete: () => calls.current.onScrolled(),
    })
    return () => {
      roll.kill()
      resize.disconnect()
      calls.current.onRoll(1)
      view.removeAttribute("data-speed-blur")
      shade.style.opacity = ""
    }
  }, [rolling, active, motion, still])

  return (
    <div className="relative col-span-full row-start-2 min-h-0">
      <div
        ref={viewport}
        data-part="thread"
        data-scroll={manual ? "manual" : "locked"}
        role="region"
        aria-label="Chat thread"
        tabIndex={manual && turns.length > 0 ? 0 : undefined}
        className={`absolute inset-0 isolate overflow-x-hidden overscroll-contain [overflow-anchor:none] [scrollbar-width:none] ${manual ? "overflow-y-auto" : "overflow-y-hidden"}`}
      >
        <div ref={content} className="relative mx-auto flex w-full max-w-[760px] flex-col gap-8 px-4 py-6">
          {turns.map(({ frame, state }) => (
            <section key={frame.F_Round} data-part="turn" data-round={frame.F_Round} data-fast={state === "fast" ? "" : undefined} className="flex flex-col gap-6">
              <Bubble text={frame.F_Prompt} />
              {state === "fast" ? <FastReply frame={frame} aspect={aspect} /> : (
                <Reveal
                  frame={frame}
                  state={state === "sending" ? "waiting" : state}
                  aspect={aspect}
                  motion={motion}
                  still={still}
                  revealMs={reveal.ms}
                  blurPx={reveal.blurPx}
                  fadeMs={reveal.fadeMs}
                  loader={{ on: !still, ms: p.loaderMs }}
                  thinkMs={p.thinkMs}
                  shimmer={p.shimmer}
                  onPreview={frame.F_Round === 1 ? p.onPreview : undefined}
                  onDeveloped={p.onDeveloped}
                />
              )}
            </section>
          ))}
        </div>
      </div>
      <div ref={veil} data-part="thread-veil" aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-0" />
    </div>
  )
}

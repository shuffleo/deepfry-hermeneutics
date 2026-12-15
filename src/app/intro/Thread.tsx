import { useEffect, useLayoutEffect, useRef, type RefObject } from "react"
import { enterRow } from "@/app/delight/AnimatedRow"
import { useSpeedRun, type SpeedRunConfig } from "@/app/delight/SpeedBlur"
import { cubicBezier } from "@/model/ease"
import { EASE_SETTLE } from "@/model/loupe"
import type { Frame } from "@/model/types"
import type { Motion } from "@/motion/gsap"
import { Bubble } from "./Bubble"
import { Reveal } from "./Reveal"

// "sent" is an auto round whose send has landed and whose develop waits for its turn (IN8). An auto round's `revealMs`
// comes from Theatre's ramp, and with `cut` its send moves the thread without the prompt's flight.
export type Turn = { frame: Frame; state: "sending" | "sent" | "developing" | "done"; revealMs?: number; cut?: boolean }

type Props = {
  turns: Turn[]
  aspect: string
  motion: Motion | null
  still: boolean
  // Through the auto rounds the thread runs like a reel: each new reply takes the last one's place on screen.
  reel: boolean
  // The auto rounds are sending.
  running: boolean
  reveal: { ms: number; blurPx: number; fadeMs: number }
  // IN16, and IN22 for the rounds sent by hand.
  loaderMs: number
  thinkMs: number
  shimmer: boolean
  // IN17 and IN18, which DL11 turns off.
  send: { ms: number; rows: boolean; rowScale: number; rowMs: number }
  // IN21, which DL12 turns off.
  speed: SpeedRunConfig
  // The composer, which leans and stretches with the thread.
  composer: RefObject<HTMLElement | null>
  // Where the sent prompt's text was in the composer.
  sentFrom: RefObject<DOMRect | null>
  onSent: (round: number) => void
  onShown: (round: number) => void
  onDeveloped: (round: number) => void
}

const SETTLE = cubicBezier(EASE_SETTLE)

// The conversation like Gemini's: the newest turn sits just above the composer and older ones leave by the top, but a
// turn taller than the thread keeps its prompt at the top and lets its reply run past the composer's edge. It moves
// by transform, never by scrolling.
export function Thread(p: Props) {
  const { turns, aspect, motion, still, reel, running, reveal, speed, sentFrom } = p
  const viewport = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const latest = turns.at(-1)
  const sending = latest?.state === "sending" ? latest.frame.F_Round : null
  const cut = still || !!latest?.cut
  const calls = useRef(p)
  const newest = useRef(latest?.frame.F_Round ?? 0)
  const reeling = useRef(reel)
  useLayoutEffect(() => {
    calls.current = p
    newest.current = latest?.frame.F_Round ?? 0
    reeling.current = reel
  })
  // Where a reply sits in its turn when the reel starts, which every later reply keeps on screen.
  const anchor = useRef<number | null>(null)
  const moving = useRef(false)
  // Each turn's resting offset, until a resize.
  const offsets = useRef(new Map<number, number>())

  const bottom = () => {
    const box = content.current
    const view = viewport.current
    return box && view ? Math.max(0, box.offsetHeight - view.clientHeight) : 0
  }
  const offsetAt = (round: number) => {
    const known = offsets.current.get(round)
    if (known !== undefined) return known
    const box = content.current
    const turn = box?.querySelector<HTMLElement>(`[data-part="turn"][data-round="${round}"]`)
    if (!box || !turn) return bottom()
    const top = turn.offsetTop - parseFloat(getComputedStyle(box).paddingTop)
    const reply = turn.querySelector<HTMLElement>('[data-part="reply"]')
    if (!reeling.current || !reply) return top
    // Layout offsets, which a row's entrance scale leaves alone. While it scales the row is the reply's offsetParent.
    let inTurn = -turn.offsetTop
    for (let n: Element | null = reply; n instanceof HTMLElement && n !== box; n = n.offsetParent) inTurn += n.offsetTop
    anchor.current ??= inTurn
    const at = top + inTurn - anchor.current
    offsets.current.set(round, at)
    return at
  }
  const offset = () => Math.min(bottom(), offsetAt(newest.current))

  // How fast the auto rounds send, from the last two sends.
  const pace = useRef({ at: null as number | null, perS: 0 })
  useEffect(() => {
    if (!running) pace.current = { at: null, perS: 0 }
  }, [running])

  const run = useSpeedRun({
    motion,
    on: speed.on && !still && reel,
    config: speed,
    content,
    warped: [viewport, p.composer],
    offsetAt,
    bottom,
    newest: () => newest.current,
    pace: () => pace.current.perS,
  })

  // A send: the prompt moves from the composer into its bubble as the bubble's fill fades in, the thread rises to make
  // room, and the reply's row grows in under it with "Thinking", all on IN17's duration and the kit's settle. A cut
  // round skips the prompt's flight and the row's entrance. From IN21's round the thread glides instead of rising.
  useLayoutEffect(() => {
    const box = content.current
    const turn = box?.querySelector(`[data-part="turn"][data-round="${sending}"]`)
    const bubble = turn?.querySelector<HTMLElement>('[data-part="bubble"]')
    const row = turn?.querySelector<HTMLElement>('[data-part="reply-row"]')
    if (sending === null || !motion || !box || !bubble || !row) return
    const { gsap } = motion
    if (reeling.current) {
      const now = performance.now()
      const last = pace.current.at
      pace.current = { at: now, perS: last === null ? 0 : 1000 / Math.max(1, now - last) }
    }
    const glides = run.glideTo(sending)
    if (cut) {
      if (!glides) gsap.set(box, { y: -offset() })
      calls.current.onSent(sending)
      return
    }
    const fill = bubble.querySelector('[data-layer="fill"]')
    gsap.set(bubble, { clearProps: "transform" })
    const rect = bubble.getBoundingClientRect()
    const pad = getComputedStyle(bubble)
    // The bubble's text, not its box, starts where the prompt's text was.
    const to = { left: rect.left + parseFloat(pad.paddingLeft), top: rect.top + parseFloat(pad.paddingTop) }
    const from = sentFrom.current
    const s = calls.current.send
    moving.current = !glides
    const tl = gsap.timeline({
      onComplete: () => {
        moving.current = false
        calls.current.onSent(sending)
      },
      defaults: { duration: s.ms / 1000, ease: SETTLE },
    })
    if (!glides) tl.fromTo(box, { y: gsap.getProperty(box, "y") }, { y: -offset() }, 0)
    if (s.rows) {
      if (from) tl.fromTo(bubble, { x: from.left - to.left, y: from.top - to.top }, { x: 0, y: 0 }, 0)
      if (fill) tl.fromTo(fill, { opacity: 0 }, { opacity: 1 }, 0)
      enterRow(tl, row, { scale: s.rowScale, ms: s.rowMs }, SETTLE, 0)
    }
    tl.set({}, {}, s.ms / 1000)
    return () => {
      moving.current = false
      tl.kill()
    }
  }, [sending, cut, motion, sentFrom])

  // A resize keeps the newest turn in place.
  useEffect(() => {
    const box = content.current
    const view = viewport.current
    if (!box || !view || !motion) return
    const ro = new ResizeObserver(() => {
      offsets.current.clear()
      if (!moving.current && !run.gliding()) motion.gsap.set(box, { y: -offset() })
    })
    ro.observe(box)
    ro.observe(view)
    return () => ro.disconnect()
  }, [motion])

  const smearFrom = speed.on && !still ? speed.from : Infinity
  return (
    <div ref={viewport} data-part="thread" className="col-span-full row-start-2 min-h-0 overflow-hidden">
      <div ref={content} className="relative mx-auto flex w-full max-w-[760px] flex-col gap-8 px-4 py-6">
        {turns.map(({ frame, state, revealMs, cut }) => (
          <section key={frame.F_Round} data-part="turn" data-round={frame.F_Round} className="flex flex-col gap-6">
            <Bubble text={frame.F_Prompt} />
            <Reveal
              frame={frame}
              state={state === "sending" || state === "sent" ? "waiting" : state}
              aspect={aspect}
              motion={motion}
              still={still}
              revealMs={revealMs ?? reveal.ms}
              blurPx={reveal.blurPx}
              fadeMs={reveal.fadeMs}
              loader={{ on: !cut, ms: p.loaderMs }}
              thinkMs={revealMs === undefined ? p.thinkMs : 0}
              shimmer={p.shimmer}
              smear={reel && frame.F_Round >= smearFrom}
              onShown={p.onShown}
              onDeveloped={p.onDeveloped}
            />
          </section>
        ))}
      </div>
    </div>
  )
}

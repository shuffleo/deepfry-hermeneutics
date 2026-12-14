import { useEffect, useLayoutEffect, useRef, type RefObject } from "react"
import type { Frame } from "@/model/types"
import type { Motion } from "@/motion/gsap"
import { turnNow } from "@/motion/theatre"
import { Message } from "@/vendor/prompt-kit/message"
import { Bubble } from "./Bubble"
import { Reveal } from "./Reveal"

// "sent" is an auto round whose send has landed and whose develop waits for its turn (IN8). An auto round's `revealMs`
// comes from Theatre's ramp, and with `cut` its send moves the thread in one step.
export type Turn = { frame: Frame; state: "sending" | "sent" | "developing" | "done"; revealMs?: number; cut?: boolean }

type Props = {
  turns: Turn[]
  aspect: string
  motion: Motion | null
  still: boolean
  // Through the auto rounds the thread runs like a reel: each new reply takes the last one's place on screen.
  reel: boolean
  reveal: { ms: number; blurPx: number; fadeMs: number }
  // Where the sent prompt's text was in the composer.
  sentFrom: RefObject<DOMRect | null>
  onSent: (round: number) => void
  onDeveloped: (round: number) => void
}

// The conversation like Gemini's: the newest turn sits just above the composer and older ones leave by the top, but a
// turn taller than the thread keeps its prompt at the top and lets its reply run past the composer's edge. It moves
// by transform, never by scrolling.
export function Thread({ turns, aspect, motion, still, reel, reveal, sentFrom, onSent, onDeveloped }: Props) {
  const viewport = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const latest = turns.at(-1)
  const sending = latest?.state === "sending" ? latest.frame.F_Round : null
  const cut = still || !!latest?.cut
  const sent = useRef(onSent)
  const newest = useRef(latest?.frame.F_Round)
  const reeling = useRef(reel)
  // Where a reply sits in its turn when the reel starts, which every later reply keeps on screen.
  const anchor = useRef<number | null>(null)
  useLayoutEffect(() => {
    sent.current = onSent
    newest.current = latest?.frame.F_Round
    reeling.current = reel
  })
  const moving = useRef(false)

  const offset = () => {
    const box = content.current
    const view = viewport.current
    if (!box || !view) return 0
    const bottom = Math.max(0, box.offsetHeight - view.clientHeight)
    const turn = box.querySelector<HTMLElement>(`[data-part="turn"][data-round="${newest.current}"]`)
    if (!turn) return bottom
    const top = turn.offsetTop - parseFloat(getComputedStyle(box).paddingTop)
    const reply = turn.querySelector('[data-part="reply"]')
    if (!reeling.current || !reply) return Math.min(bottom, top)
    const inTurn = reply.getBoundingClientRect().top - turn.getBoundingClientRect().top
    anchor.current ??= inTurn
    return Math.min(bottom, top + inTurn - anchor.current)
  }

  // A send: the prompt moves from the composer into its bubble, the thread rises to make room, and the reply's
  // place fades in, all on Theatre's turn timing. A cut makes the same move in one step.
  useLayoutEffect(() => {
    const box = content.current
    const turn = box?.querySelector(`[data-part="turn"][data-round="${sending}"]`)
    const bubble = turn?.querySelector<HTMLElement>('[data-part="bubble"]')
    const reply = turn?.querySelector<HTMLElement>('[data-part="reply"]')
    if (sending === null || !motion || !box || !bubble || !reply) return
    const { gsap } = motion
    const rise = -offset()
    if (cut) {
      gsap.set(box, { y: rise })
      sent.current(sending)
      return
    }
    gsap.set(bubble, { clearProps: "transform" })
    const box2 = bubble.getBoundingClientRect()
    const pad = getComputedStyle(bubble)
    // The bubble's text, not its box, starts where the prompt's text was.
    const to = { left: box2.left + parseFloat(pad.paddingLeft), top: box2.top + parseFloat(pad.paddingTop) }
    const from = sentFrom.current
    const t = turnNow()
    moving.current = true
    const tl = gsap.timeline({
      onComplete: () => {
        moving.current = false
        sent.current(sending)
      },
      defaults: { duration: t.sendMs / 1000, ease: t.sendEase },
    })
    tl.fromTo(box, { y: gsap.getProperty(box, "y") }, { y: rise }, 0)
    if (from) tl.fromTo(bubble, { x: from.left - to.left, y: from.top - to.top }, { x: 0, y: 0 }, 0)
    tl.fromTo(reply, { opacity: 0 }, { opacity: 1 }, 0)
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
      if (!moving.current) motion.gsap.set(box, { y: -offset() })
    })
    ro.observe(box)
    ro.observe(view)
    return () => ro.disconnect()
  }, [motion])

  return (
    <div ref={viewport} data-part="thread" className="col-span-full row-start-2 min-h-0 overflow-hidden">
      <div ref={content} className="relative mx-auto flex w-full max-w-[760px] flex-col gap-8 px-4 py-6">
        {turns.map(({ frame, state, revealMs }) => (
          <section key={frame.F_Round} data-part="turn" data-round={frame.F_Round} className="flex flex-col gap-6">
            <Bubble text={frame.F_Prompt} />
            <Message className="justify-start">
              <Reveal
                frame={frame}
                state={state === "sending" || state === "sent" ? "waiting" : state}
                aspect={aspect}
                motion={motion}
                still={still}
                revealMs={revealMs ?? reveal.ms}
                blurPx={reveal.blurPx}
                fadeMs={reveal.fadeMs}
                onDeveloped={onDeveloped}
              />
            </Message>
          </section>
        ))}
      </div>
    </div>
  )
}

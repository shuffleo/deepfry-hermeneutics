import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import type { Frame } from "@/model/types"
import type { Motion } from "@/motion/gsap"
import { turnNow } from "@/motion/theatre"
import { Message } from "@/vendor/prompt-kit/message"
import { ThinkingBar } from "@/vendor/prompt-kit/thinking-bar"
import { stillOf } from "./stills"

type Props = {
  frame: Frame
  // "waiting" until the turn's send lands, then "developing" until this calls onDeveloped.
  state: "waiting" | "developing" | "done"
  aspect: string
  motion: Motion | null
  still: boolean
  revealMs: number
  blurPx: number
  fadeMs: number
  // IN16: the reply starts as a gray skeleton, and the blurred thumb fades in over it for `ms` before the develop. Off,
  // as in the cut rounds, the thumb holds the image's place from the first frame.
  loader: { on: boolean; ms: number }
  // IN22: how long the reply thinks once its send lands and before it loads; 0 where the cadence has thought for it.
  thinkMs: number
  // DL10: "Thinking" shimmers.
  shimmer: boolean
  onPreview?: () => void
  onDeveloped: () => void
}

type Stage = "thinking" | "loading" | "revealing" | "developed"

// One sweep of the shimmer across "Thinking", in seconds.
const SHIMMER_S = 1.6

export const imageName = (frame: Frame) => frame.F_Alt ?? `Image ${String(frame.F_Round).padStart(2, "0")}`

// Fast chats show the finished result immediately, with one preloaded still and no reveal timeline.
export function FastReply({ frame, aspect }: { frame: Frame; aspect: string }) {
  return (
    <Message data-part="reply-row" data-round={frame.F_Round} className="flex-col items-start gap-2">
      <div data-part="thinking" aria-hidden="true" className="text-muted-foreground flex h-6 items-center text-sm">Show thinking</div>
      <img
        data-part="reply"
        data-round={frame.F_Round}
        data-developed=""
        alt={imageName(frame)}
        src={`/media/${frame.F_Src.thumb}`}
        className="bg-secondary object-cover"
        style={{ width: "min(80vw, 400px)", aspectRatio: aspect }}
      />
    </Message>
  )
}

// IN5, IN16 and IN22: Gemini's reply. "Thinking" gives way to a gray skeleton at the image's ratio; the thumb tier,
// upscaled under a static blur, then fades in over the skeleton, and a band sharp above a soft lower edge comes down
// over it carrying the mid tier, which moves against it so the picture holds still while the band uncovers it top to
// bottom. "Thinking" then reads "Show thinking", as Gemini's does once it has answered. Under reduced motion (AX1) the
// mid fades in instead, and nothing shimmers or pulses.
export function Reveal({ frame, state, aspect, motion, still, revealMs, blurPx, fadeMs, loader, thinkMs, shimmer, onPreview, onDeveloped }: Props) {
  const band = useRef<HTMLDivElement>(null)
  const mid = useRef<HTMLImageElement>(null)
  const status = useRef<HTMLDivElement>(null)
  const thumbHost = useRef<HTMLDivElement>(null)
  const thumbUrl = `/media/${frame.F_Src.thumb}`
  const developed = useRef(state === "done")
  const [stage, setStage] = useState<Stage>(developed.current ? "developed" : "thinking")
  // How the reply starts hidden is fixed when it mounts, before any frame shows it, and never re-rendered, so React
  // never writes over the transforms and opacity GSAP takes them on from.
  const [start] = useState(() => ({ still, share: turnNow().bandShare, hidden: !developed.current, loader: loader.on && !developed.current }))
  const calls = useRef(onDeveloped)
  useLayoutEffect(() => {
    calls.current = onDeveloped
  })

  // The thumb holds the image's place from the reply's first frame, so it is the element that already decoded it.
  useLayoutEffect(() => {
    const host = thumbHost.current
    if (!host) return
    const img = stillOf(thumbUrl)
    img.alt = ""
    img.dataset.layer = "thumb"
    img.className = "absolute object-cover"
    img.style.opacity = start.loader ? "0" : "1"
    host.append(img)
    return () => {
      if (img.parentNode === host) img.remove()
    }
  }, [thumbUrl, start])
  useLayoutEffect(() => {
    Object.assign(stillOf(thumbUrl).style, {
      inset: `${-2 * blurPx}px`,
      width: `calc(100% + ${4 * blurPx}px)`,
      height: `calc(100% + ${4 * blurPx}px)`,
      filter: `blur(${blurPx}px)`,
      // Once the mid covers it, the blurred thumb stops costing a filtered layer in a thread of 50.
      visibility: stage === "developed" ? "hidden" : "",
    })
  }, [thumbUrl, blurPx, stage])

  const timing = useRef({ revealMs, fadeMs, loaderMs: loader.ms, thinkMs })
  useLayoutEffect(() => {
    timing.current = { revealMs, fadeMs, loaderMs: loader.ms, thinkMs }
  })
  useEffect(() => {
    const img = mid.current
    const b = band.current
    if (state !== "developing" || developed.current || !motion || !img || !b) return
    const { gsap } = motion
    const t = timing.current
    let live = true
    let think: { kill(): void } | undefined
    let tl: { kill(): void } | undefined
    const thought = new Promise<void>((resolve) => {
      if (!start.still && t.thinkMs >= 160 && status.current) {
        think = gsap.to(status.current, { opacity: 0, duration: 0.16, delay: (t.thinkMs - 160) / 1000, ease: "power1.in", onComplete: resolve })
      } else {
        think = gsap.delayedCall(t.thinkMs / 1000, resolve)
      }
    })
    void Promise.all([img.decode().catch(() => {}), thought]).then(() => {
      if (!live) return
      const finish = () => {
        developed.current = true
        setStage("developed")
        calls.current()
      }
      const timeline = gsap.timeline({ onComplete: finish })
      tl = timeline
      let at = 0
      if (start.loader) {
        at = t.loaderMs / 1000
        const hold = at * 0.32
        timeline.call(() => {
          if (status.current) gsap.set(status.current, { clearProps: "opacity" })
          setStage("loading")
        }, undefined, 0)
        timeline.fromTo(stillOf(thumbUrl), { opacity: 0 }, { opacity: 1, duration: at - hold, ease: "sine.inOut" }, hold)
      }
      timeline.call(() => setStage("revealing"), undefined, at)
      if (start.still) {
        timeline.to(img, { opacity: 1, duration: t.fadeMs / 1000, ease: "none" }, at)
        return
      }
      const { revealEase } = turnNow()
      const develop = { duration: t.revealMs / 1000, ease: revealEase }
      timeline.fromTo(b, { y: 0, yPercent: -100 }, { yPercent: 0, ...develop }, at)
      timeline.fromTo(img, { y: 0, yPercent: 100 * (1 + start.share) }, { yPercent: 0, ...develop }, at)
    })
    return () => {
      live = false
      think?.kill()
      tl?.kill()
    }
  }, [state, motion, start, frame.F_Round, thumbUrl])

  const moves = start.hidden && !start.still
  const bandStyle = {
    height: `${100 * (1 + start.share)}%`,
    "--band": `${(100 * start.share) / (1 + start.share)}%`,
    transform: moves ? "translateY(-100%)" : undefined,
  } as CSSProperties
  const midStyle: CSSProperties = {
    height: `${100 / (1 + start.share)}%`,
    transform: moves ? `translateY(${100 * (1 + start.share)}%)` : undefined,
    opacity: start.hidden && start.still ? 0 : undefined,
  }
  const thinking = stage === "thinking"
  return (
    <Message data-part="reply-row" data-round={frame.F_Round} className="flex-col items-start gap-2">
      <div ref={status} data-part="thinking" data-thinking={thinking ? "" : undefined} aria-hidden="true" className="text-muted-foreground flex h-6 items-center text-sm">
        {thinking && shimmer && !still ? <ThinkingBar shimmer={{ duration: SHIMMER_S }} /> : thinking ? "Thinking" : <span className={start.loader ? "intro-thinking-done" : undefined}>Show thinking</span>}
      </div>
      <div className="relative">
        <div
          role="img"
          aria-label={imageName(frame)}
          data-part="reply"
          data-round={frame.F_Round}
          data-stage={stage}
          data-revealing={stage === "revealing" ? "" : undefined}
          data-developed={stage === "developed" ? "" : undefined}
          className={`relative shrink-0 overflow-hidden ${start.loader && thinking ? "" : "bg-secondary"}`}
          style={{ width: "min(80vw, 400px)", aspectRatio: aspect }}
        >
          {start.loader && stage === "loading" && <div data-layer="skeleton" className="absolute inset-0" />}
          <div ref={thumbHost} className="contents" />
          <div ref={band} data-layer="band" className="absolute inset-x-0 top-0 overflow-hidden" style={bandStyle}>
            <img ref={mid} data-layer="mid" src={`/media/${frame.F_Src.mid}`} alt="" decoding="async" className="absolute inset-x-0 top-0 w-full object-cover" style={midStyle} />
          </div>
        </div>
        {onPreview && stage === "developed" && (
          <button
            type="button"
            data-part="open-image-preview"
            aria-label={`Enlarge ${imageName(frame)}`}
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true })
              onPreview()
            }}
            className="focus-visible:outline-ring absolute inset-0 cursor-zoom-in rounded-[var(--intro-radius)] focus-visible:outline-2 focus-visible:outline-offset-2"
          />
        )}
      </div>
    </Message>
  )
}

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import type { Frame } from "@/model/types"
import type { Motion } from "@/motion/gsap"
import { turnNow } from "@/motion/theatre"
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
  onDeveloped: (round: number) => void
}

export const imageName = (frame: Frame) => frame.F_Alt ?? `Image ${String(frame.F_Round).padStart(2, "0")}`

// IN5: Gemini's reply develops. The thumb tier, upscaled under a static blur, holds the image's place; a band sharp
// above a soft lower edge then comes down over it carrying the mid tier, which moves against it so the picture holds
// still while the band uncovers it top to bottom. Under reduced motion (AX1) the mid fades in instead.
export function Reveal({ frame, state, aspect, motion, still, revealMs, blurPx, fadeMs, onDeveloped }: Props) {
  const band = useRef<HTMLDivElement>(null)
  const mid = useRef<HTMLImageElement>(null)
  const thumbHost = useRef<HTMLDivElement>(null)
  const thumbUrl = `/media/${frame.F_Src.thumb}`
  const developed = useRef(state === "done")
  const [stage, setStage] = useState<"hidden" | "revealing" | "developed">(developed.current ? "developed" : "hidden")
  // How the reply starts hidden is fixed when it mounts, before any frame shows it, and never re-rendered, so React
  // never writes over the transforms and opacity GSAP takes them on from.
  const [start] = useState(() => ({ still, share: turnNow().bandShare, hidden: !developed.current }))
  const done = useRef(onDeveloped)
  useLayoutEffect(() => {
    done.current = onDeveloped
  })

  // The thumb holds the image's place from the reply's first frame, so it is the element that already decoded it.
  useLayoutEffect(() => {
    const host = thumbHost.current
    if (!host) return
    const img = stillOf(thumbUrl)
    img.alt = ""
    img.dataset.layer = "thumb"
    img.className = "absolute object-cover"
    host.append(img)
    return () => {
      if (img.parentNode === host) img.remove()
    }
  }, [thumbUrl])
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

  useEffect(() => {
    const img = mid.current
    const b = band.current
    if (state !== "developing" || developed.current || !motion || !img || !b) return
    let live = true
    let tween: { kill(): void } | undefined
    const finish = () => {
      developed.current = true
      setStage("developed")
      done.current(frame.F_Round)
    }
    void img
      .decode()
      .catch(() => {})
      .then(() => {
        if (!live) return
        setStage("revealing")
        const { gsap } = motion
        if (start.still) {
          tween = gsap.to(img, { opacity: 1, duration: fadeMs / 1000, ease: "none", onComplete: finish })
          return
        }
        const { revealEase } = turnNow()
        tween = gsap
          .timeline({ onComplete: finish, defaults: { duration: revealMs / 1000, ease: revealEase } })
          .fromTo(b, { y: 0, yPercent: -100 }, { yPercent: 0 }, 0)
          .fromTo(img, { y: 0, yPercent: 100 * (1 + start.share) }, { yPercent: 0 }, 0)
      })
    return () => {
      live = false
      tween?.kill()
    }
  }, [state, motion, start, revealMs, fadeMs, frame.F_Round])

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
  return (
    <div
      role="img"
      aria-label={imageName(frame)}
      data-part="reply"
      data-round={frame.F_Round}
      data-revealing={stage === "revealing" ? "" : undefined}
      data-developed={stage === "developed" ? "" : undefined}
      className="bg-secondary relative shrink-0 overflow-hidden rounded-2xl"
      style={{ width: "min(80vw, 400px)", aspectRatio: aspect }}
    >
      <div ref={thumbHost} className="contents" />
      <div ref={band} data-layer="band" className="absolute inset-x-0 top-0 overflow-hidden" style={bandStyle}>
        <img ref={mid} data-layer="mid" src={`/media/${frame.F_Src.mid}`} alt="" decoding="async" className="absolute inset-x-0 top-0 w-full object-cover" style={midStyle} />
      </div>
    </div>
  )
}

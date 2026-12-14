import { useLayoutEffect, useRef, useState } from "react"
import type { Motion } from "@/motion/gsap"
import { rampNow } from "@/motion/theatre"

type Props = { round: number; total: number; motion: Motion | null; still: boolean }

const pad = (n: number) => String(n).padStart(2, "0")
const HALF = { top: "inset(0 0 50% 0)", bottom: "inset(50% 0 0 0)" }

// One split-flap digit. A change folds the old digit's top half down over the new one, then the new digit's bottom
// half falls into place, each half in half of Theatre's flipMs.
function Flap({ digit, motion, still }: { digit: string; motion: Motion | null; still: boolean }) {
  const [from, setFrom] = useState(digit)
  const top = useRef<HTMLSpanElement>(null)
  const bottom = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (digit === from) return
    if (still || !motion || !top.current || !bottom.current) {
      setFrom(digit)
      return
    }
    const half = rampNow(0).flipMs / 2000
    const tl = motion.gsap
      .timeline({ onComplete: () => setFrom(digit) })
      .fromTo(top.current, { rotationX: 0 }, { rotationX: -90, duration: half, ease: "power1.in" })
      .fromTo(bottom.current, { rotationX: 90 }, { rotationX: 0, duration: half, ease: "power1.out" })
    return () => {
      tl.kill()
    }
  }, [digit, from, motion, still])
  const layer = "absolute inset-0 flex items-center justify-center backface-hidden"
  const turning = digit !== from
  return (
    <span className="bg-secondary relative inline-block h-7 w-5 overflow-hidden rounded-[4px] [perspective:120px]">
      <span className={layer} style={{ clipPath: HALF.top }}>
        {digit}
      </span>
      <span className={layer} style={{ clipPath: HALF.bottom }}>
        {from}
      </span>
      {turning && (
        <>
          <span ref={top} className={`${layer} bg-secondary origin-center`} style={{ clipPath: HALF.top }}>
            {from}
          </span>
          <span ref={bottom} className={`${layer} bg-secondary origin-center`} style={{ clipPath: HALF.bottom, transform: "rotateX(90deg)" }}>
            {digit}
          </span>
        </>
      )}
    </span>
  )
}

// The round counter, flipping through its digits like a departure board rather than fading them. Screen readers hear
// the live region instead (AX3).
export function Counter({ round, total, motion, still }: Props) {
  const value = pad(round)
  return (
    <span data-part="round-counter" data-value={value} aria-hidden="true" className="text-muted-foreground flex items-center gap-1 text-sm tabular-nums">
      {Array.from(value).map((d, i) => (
        <Flap key={i} digit={d} motion={motion} still={still} />
      ))}
      <span className="ml-1">/ {pad(total)}</span>
    </span>
  )
}

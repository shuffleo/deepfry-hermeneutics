import { BlurFade } from "@/app/delight/BlurFade"
import { NumberTicker, padded } from "@/app/delight/NumberTicker"
import type { Motion } from "@/motion/gsap"
import type { SpringConfig } from "@/motion/spring"

type Props = {
  round: number
  // Once image 01 shows; until then there is nothing to count.
  shown: boolean
  motion: Motion | null
  still: boolean
  // IN15, and DL9 for the roll.
  ticker: { on: boolean; spring: SpringConfig }
  fade: { ms: number; risePx: number }
}

// The round counter, top right: it fades in with the first image and rolls up to each new round like an odometer.
// Screen readers hear the live region instead (AX3).
export function Counter({ round, shown, motion, still, ticker, fade }: Props) {
  return (
    <BlurFade
      show={shown}
      motion={motion}
      ms={fade.ms}
      risePx={fade.risePx}
      still={still}
      data-part="round-counter"
      data-value={padded(round, 2)}
      data-shown={shown ? "" : undefined}
      aria-hidden="true"
      className="text-muted-foreground text-sm font-medium"
    >
      <NumberTicker value={round} motion={motion} spring={ticker.spring} roll={ticker.on && !still} />
    </BlurFade>
  )
}

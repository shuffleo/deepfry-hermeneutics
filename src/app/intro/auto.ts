import type { Ramp } from "@/motion/theatre"
import type { TypingConfig } from "@/motion/typing"

// AX1: under reduced motion the auto rounds keep this interval, whatever the ramp says.
export const STILL_INTERVAL_MS = 400

// `thinkMs` is IN22's beat between a send landing and its develop, while the reply shows "Thinking".
export type CadenceConfig = { first: number; last: number; minIntervalMs: number; still: boolean; thinkMs: number }

export type CadenceHooks = {
  // The page's clock, which GSAP runs on, so a paused clock in a spec pauses the rounds too.
  now(): number
  later(ms: number, fn: () => void): () => void
  ramp(round: number): Ramp
  send(round: number): void
  reveal(round: number, ms: number): void
  done(): void
}

type Progress = { readyAt?: number; decoded: boolean; landed: boolean; thinking: boolean; shown: boolean }

// IN8 and IN12: when each auto round sends and develops. A round sends its Theatre interval, clamped to the floor,
// after its prompt is ready, and not before its image has decoded, the round before has shown its image, and, for
// the first, Theatre's core has loaded. A round thinks for IN22's beat once its send has landed and its image has
// decoded, then develops, which a typed round starts with IN16's loader. After the last develops and Theatre's hold,
// the rounds are done.
export class Cadence {
  private readonly rounds = new Map<number, Progress>()
  private next: number
  private theatreLoaded = false
  private stopped = false
  private timer: { round: number; cancel: () => void } | null = null
  private ending: (() => void) | null = null
  private readonly thinking = new Set<() => void>()

  constructor(
    private readonly config: CadenceConfig,
    private readonly hooks: CadenceHooks,
  ) {
    this.next = config.first
  }

  private at(round: number): Progress {
    let p = this.rounds.get(round)
    if (!p) this.rounds.set(round, (p = { decoded: false, landed: false, thinking: false, shown: false }))
    return p
  }

  intervalOf(round: number): number {
    if (this.config.still) return STILL_INTERVAL_MS
    return Math.max(this.config.minIntervalMs, Math.round(this.hooks.ramp(round).intervalMs))
  }

  // The round's prompt has typed out, or shows whole.
  ready(round: number, overlapMs = 0) {
    this.at(round).readyAt ??= this.hooks.now() - overlapMs
    this.tick()
  }

  // The round's thumb and mid have decoded.
  decoded(round: number) {
    this.at(round).decoded = true
    this.tick()
  }

  theatre() {
    this.theatreLoaded = true
    this.tick()
  }

  // The round's send has landed in the thread.
  sent(round: number) {
    this.at(round).landed = true
    this.tick()
  }

  // The round's image shows, past any loader, so the next round's image cannot show before it.
  shown(round: number) {
    this.at(round).shown = true
    this.tick()
  }

  revealed(round: number) {
    if (this.stopped || round !== this.config.last || this.ending) return
    this.ending = this.hooks.later(Math.round(this.hooks.ramp(round).holdMs), () => this.hooks.done())
  }

  stop() {
    this.stopped = true
    this.timer?.cancel()
    this.ending?.()
    for (const cancel of this.thinking) cancel()
    this.thinking.clear()
    this.timer = null
  }

  private reveal(round: number) {
    this.hooks.reveal(round, Math.round(this.hooks.ramp(round).revealMs))
  }

  private tick() {
    if (this.stopped) return
    for (const [round, p] of this.rounds) {
      if (!p.landed || !p.decoded || p.thinking) continue
      p.thinking = true
      if (this.config.thinkMs <= 0) {
        this.reveal(round)
        continue
      }
      const cancel = this.hooks.later(this.config.thinkMs, () => {
        this.thinking.delete(cancel)
        if (this.stopped) return
        this.reveal(round)
        this.tick()
      })
      this.thinking.add(cancel)
    }
    const round = this.next
    if (round > this.config.last) return
    const p = this.at(round)
    if (p.readyAt === undefined || !p.decoded) return
    if (round === this.config.first ? !this.theatreLoaded : !this.at(round - 1).shown) return
    const wait = p.readyAt + this.intervalOf(round) - this.hooks.now()
    if (wait > 0) {
      if (this.timer?.round === round) return
      const cancel = this.hooks.later(wait, () => {
        this.timer = null
        this.tick()
      })
      this.timer = { round, cancel }
      return
    }
    this.timer?.cancel()
    this.timer = null
    this.next = round + 1
    this.hooks.send(round)
  }
}

// Readable accelerated typing first; then a short burst inside the interval rather than a static prompt.
export function autoTyping(round: number, o: { until: number; intervalMs: number; speed: number; typing: TypingConfig; mode: "type" | "whole" }) {
  const { typing } = o
  const boost = (2 * Math.sqrt(900 / o.intervalMs)) * o.speed
  return {
    mode: o.mode,
    budgetMs: round > o.until && o.mode === "type" ? Math.min(140, o.intervalMs * 0.48 / o.speed) : undefined,
    config: { ...typing, cps: typing.cps * boost, punctMs: typing.punctMs / boost },
  }
}

export type FrameMeter = {
  frame(now: number): void
  // The next frame starts a new run, so time spent paused never counts as missed.
  pause(): void
  dropped(): number
}

// Counts display frames that never drew while the clock ran. The display's interval is the shortest gap seen, so
// 60 Hz and 120 Hz screens both count true misses.
export function createFrameMeter(): FrameMeter {
  let last: number | null = null
  let interval = Infinity
  let missed = 0
  return {
    frame(now) {
      if (last !== null) {
        const gap = now - last
        if (gap >= 4) interval = Math.min(interval, gap)
        if (Number.isFinite(interval) && gap > interval * 1.5) missed += Math.round(gap / interval) - 1
      }
      last = now
    },
    pause() {
      last = null
    },
    dropped: () => missed,
  }
}

import type { CDPSession, Page } from "@playwright/test"

declare global {
  interface Window {
    __probe?: { done: boolean; result: unknown }
  }
}

export const PERF_PROJECTS = ["desktop-chromium", "desktop-webkit", "touch-throttled"]

// What the probe page prints for one play scenario (public/probe/probe.js).
export type PlayResult = {
  refused: boolean
  endedAt: number
  playedMs: number
  frames: number
  sources: Record<string, number>
  stall: { waiting: number; stalled: number; underruns: number; pass: boolean }
  seam: { maxGapMs: number; p95GapMs: number; gapsOver62ms: number; blank: number; maxStaleMs: number; pass: boolean }
  memory: { decodedMb: number; heapMb: number | null; contextLosses: number; pass: boolean }
  dropped: number
}

// One live scrub in the scrub scenario: a drag at one speed or a hover sweep.
export type DragRun = { inputs: number; p95DelayMs: number; fps: number; thumbShare: number; blank: number }

// What the probe page prints for one scrub scenario: tap-scrub, drag-scrub and settle.
export type TapRun = { to: number; firstMs: number; fps: number; holdMs: number; lateMs: number; on: boolean }

export type ScrubResult = {
  tap: { taps: number; firstFrameP95Ms: number; minFps: number; maxHoldMs: number; late: number; offTarget: number; runs: TapRun[]; pass: boolean }
  drag: { slow: DragRun; fast: DragRun; skim: DragRun; pass: boolean }
  // From pointer up and from the last wheel event to the still; the limit applies past idleMs.
  settle: { idleMs: number; dragMs: number; wheelMs: number; pass: boolean }
}

// One 2 s shuttle in the transport scenario, from SHUTTLE_START to the release.
export type ShuttleRun = {
  ms: number
  travelledMs: number
  maxRate: number
  fps: number
  // How long ago, in wall time, the playhead was where the oldest presented frame shows.
  maxAgeMs: number
  maxStaleMs: number
  thumbShare: number
  blank: number
  landedMs: number
  pass: boolean
}

// What the probe page prints for one transport scenario: step and shuttle.
export type TransportResult = {
  // unloaded: steps whose frame had neither its still nor its thumb in memory.
  step: { steps: number; p95Ms: number; maxMs: number; thumbs: number; unloaded: number; pass: boolean }
  shuttle: { forward: ShuttleRun; back: ShuttleRun; pass: boolean }
}

// The 4x CPU throttle and the 10 Mbps, 100 ms network of the touch-throttled project.
export async function throttle(cdp: CDPSession) {
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 100, downloadThroughput: (10e6 / 8) | 0, uploadThroughput: (10e6 / 8) | 0 })
}

// Runs one scenario on the probe page. Chromium adds the JS heap from CDP, sampled every 2 s.
export async function runProbe<Result = PlayResult>(page: Page, scenario: string, o: { throttle: boolean }) {
  const chromium = page.context().browser()?.browserType().name() === "chromium"
  const cdp = chromium ? await page.context().newCDPSession(page) : null
  if (cdp && o.throttle) await throttle(cdp)
  await cdp?.send("Performance.enable")
  const heap: number[] = []
  const timer = cdp
    ? setInterval(() => {
        cdp
          .send("Performance.getMetrics")
          .then(({ metrics }) => heap.push(metrics.find((m) => m.name === "JSHeapUsedSize")?.value ?? 0))
          .catch(() => {})
      }, 2000)
    : null
  try {
    await page.goto(`/probe/?only=${scenario}&auto=1`)
    await page.waitForFunction(() => window.__probe?.done, null, { timeout: 300_000, polling: 1000 })
  } finally {
    if (timer) clearInterval(timer)
  }
  const result = await page.evaluate(() => window.__probe!.result as { touchPoints: number; scenarios: Record<string, unknown> })
  const play = result.scenarios[scenario] as Result & { error?: string }
  if (play.error) throw new Error(`${scenario}: ${play.error}`)
  return { scenario, touch: result.touchPoints > 0, play, heapMb: heap.length ? Math.round(Math.max(...heap) / 2 ** 20) : null }
}

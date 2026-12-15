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
  stall: { underruns: number; pass: boolean }
  seam: { maxGapMs: number; p95GapMs: number; gapsOver62ms: number; blank: number; maxStaleMs: number; pass: boolean }
  memory: { decodedMb: number; heapMb: number | null; contextLosses: number; pass: boolean }
  dropped: number
}

// What the probe page prints for the fade scenario: the crossfades during playback, timed, then read for luminance.
export type FadeResult = {
  rounds: number
  fadeFrames: number
  maxGapMs: number
  p95GapMs: number
  gapsOver25ms: number
  blank: number
  lumaFrames: number
  lumaOff: number
  pass: boolean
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
  // unloaded: steps whose frame had neither its still nor its thumb in memory. lateStill: steps whose still was not
  // alone on screen by image.fadeMs plus 50 ms.
  step: { steps: number; p95Ms: number; maxMs: number; thumbs: number; unloaded: number; maxStillMs: number; lateStill: number; pass: boolean }
  shuttle: { forward: ShuttleRun; back: ShuttleRun; pass: boolean }
}

// Times every animation frame from now until the returned stop(), which counts the 60 Hz frames that never drew and
// their share of the time measured.
export async function recordDroppedFrames(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __gaps: number[]; __last: number; __raf: number }
    w.__gaps = []
    w.__last = performance.now()
    const tick = (t: number) => {
      w.__gaps.push(t - w.__last)
      w.__last = t
      w.__raf = requestAnimationFrame(tick)
    }
    w.__raf = requestAnimationFrame(tick)
  })
  return async () => {
    const gaps = await page.evaluate(() => {
      const w = window as unknown as { __gaps: number[]; __raf: number }
      cancelAnimationFrame(w.__raf)
      return w.__gaps.slice(1)
    })
    const frame = 1000 / 60
    const dropped = gaps.reduce((n, g) => n + Math.max(0, Math.round(g / frame) - 1), 0)
    return { frames: gaps.length, dropped, share: dropped / (gaps.reduce((a, b) => a + b, 0) / frame) }
  }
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

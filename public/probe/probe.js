// The device probe. It runs every scenario on the device it is opened on and prints one JSON result, headed by the
// user agent, the OS version and the viewport in each orientation. It is plain JavaScript served as is, so every
// preview has it without a build, and the @perf specs drive this same page.
//
// ?only=play,fade runs some scenarios; scrub, on the demo timelines, runs only when named there. ?rounds=N plays N
// rounds instead of the whole timeline and steps N frames each way instead of 25, and ?auto=1 runs on load.
// window.__probe holds { done, result } for Playwright.

const params = new URLSearchParams(location.search)
const ONLY = params.get("only")?.split(",") ?? null
const ROUNDS = Number(params.get("rounds")) || 0
const RUNNING = "hk-probe-running"
// The pass predicates' thresholds, desktop and touch.
const SEAM_GAP_MS = 62.5
const MEMORY_MB = { desktop: 400, touch: 300 }
const SCRUB_LIMIT = {
  desktop: { firstMs: 50, fps: 30, delayMs: 50, settleMs: 100 },
  touch: { firstMs: 80, fps: 24, delayMs: 80, settleMs: 150 },
}
const STEP_MS = { desktop: 50, touch: 80 }
const SHUTTLE_LIMIT = { fps: 24, ageMs: 100 }
// `fade`: no gap between frames presented during a crossfade over this, and no frame darker or brighter than the stills
// either side of it by more than this share of full scale.
const FADE_GAP_MS = 25
const FADE_LUMA = 0.03
// `settle` allows its limit on top of scrub.idleMs: this origin's saved demo value, else the default in src/demo/settings.ts.
const idleMs = () => JSON.parse(localStorage.getItem("hk-maxxing:demo-settings") ?? "{}").values?.["scrub.idleMs"] ?? 120
// `step` wants the target's still alone on screen by image.fadeMs plus 50 ms: this origin's saved value, else the default.
const fadeMs = () => JSON.parse(localStorage.getItem("hk-maxxing:settings") ?? "{}").values?.["image.fadeMs"] ?? 150

const $ = (id) => document.getElementById(id)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const touch = navigator.maxTouchPoints > 0
const mb = (bytes) => Math.round((bytes / 2 ** 20) * 10) / 10

window.__probe = { done: false, result: null }

const result = {
  probe: 1,
  ua: navigator.userAgent,
  os: osVersion(navigator.userAgent),
  dpr: devicePixelRatio,
  touchPoints: navigator.maxTouchPoints,
  viewport: { portrait: null, landscape: null },
  reloadedDuringRun: sessionStorage.getItem(RUNNING),
  hiddenDuringRun: false,
  started: null,
  finished: null,
  query: location.search,
  scenarios: {},
}
sessionStorage.removeItem(RUNNING)

export function osVersion(ua) {
  const ios = /(?:iPhone|CPU) OS (\d+)_(\d+)(?:_(\d+))?/.exec(ua)
  if (ios) return `iOS ${ios.slice(1).filter(Boolean).join(".")}`
  const safari = /Version\/([\d.]+)/.exec(ua)?.[1]
  // iPadOS Safari reports a Mac; its Safari version follows the OS version.
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return `iPadOS (Mac user agent, Safari ${safari ?? "?"})`
  const mac = /Mac OS X (\d+)[._](\d+)(?:[._](\d+))?/.exec(ua)
  if (mac) return `macOS (user agent says ${mac.slice(1).filter(Boolean).join(".")}, frozen)`
  const android = /Android ([\d.]+)/.exec(ua)
  if (android) return `Android ${android[1]}`
  const win = /Windows NT ([\d.]+)/.exec(ua)
  if (win) return `Windows NT ${win[1]}`
  return /Linux/.test(ua) ? "Linux" : "unknown"
}

// Each orientation keeps the last size seen in it, so turning the device once records both.
function recordViewport() {
  const orientation = matchMedia("(orientation: portrait)").matches ? "portrait" : "landscape"
  result.viewport[orientation] = {
    innerWidth: innerWidth,
    innerHeight: innerHeight,
    visualViewport: visualViewport ? { width: Math.round(visualViewport.width), height: Math.round(visualViewport.height) } : null,
    screen: { width: screen.width, height: screen.height },
  }
  if (!busy) render()
}
let busy = false
addEventListener("resize", recordViewport)
addEventListener("orientationchange", () => setTimeout(recordViewport, 300))
document.addEventListener("visibilitychange", () => {
  if (busy && document.hidden) result.hiddenDuringRun = true
})

function render() {
  $("out").textContent = JSON.stringify(result, null, 2)
}
const status = (text) => ($("status").textContent = text)
const progress = (text) => ($("progress").textContent = text)

async function waitFor(read, timeoutMs, what) {
  const until = performance.now() + timeoutMs
  for (;;) {
    const value = read()
    if (value) return value
    if (performance.now() > until) throw new Error(`timed out waiting for ${what}`)
    await sleep(50)
  }
}

async function firstView() {
  const registry = await (await fetch("/media/registry.json", { cache: "no-cache" })).json()
  const entry = registry.views[0]
  return entry && { key: entry.V_Key, manifest: await (await fetch(`/media/${entry.V_Manifest}`)).json() }
}

function webgl() {
  const gl = document.createElement("canvas").getContext("webgl2")
  if (!gl) return { webgl2: false }
  const info = gl.getExtension("WEBGL_debug_renderer_info")
  return {
    webgl2: true,
    renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    vendor: info ? gl.getParameter(info.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    loseContext: !!gl.getExtension("WEBGL_lose_context"),
  }
}

// Frame r + 1 starts at starts[r]; the last start is the end of the play.
const startsOf = (engine) => [...engine.timeline().starts]

// The editor inside a same-origin frame filling the viewport, driven through the engine's probe hook. `page` names
// another page with the same engine, as the demo timelines do.
async function inEditor(view, use, page = "/") {
  const query = page === "/" ? "&intro=skip" : ""
  const frame = Object.assign(document.createElement("iframe"), { className: "editor", src: `${page}?v=${encodeURIComponent(view.key)}${query}`, title: "Editor" })
  document.body.append(frame)
  try {
    const engine = await waitFor(() => frame.contentWindow?.__hkEngine, 60_000, "the editor")
    await waitFor(() => engine.presented().at(-1)?.source === "still", 60_000, "the first still")
    return await use(engine, frame.contentWindow)
  } finally {
    progress("")
    frame.remove()
  }
}

// One play in the editor.
async function play(view, name) {
  if (!view) return { skipped: "view not in this build" }
  return inEditor(view, async (engine, win) => {
    const starts = startsOf(engine)
    const total = starts.at(-1)
    const stopAt = ROUNDS > 0 && ROUNDS < starts.length - 1 ? starts[ROUNDS] : total
    // A viewer looks at the first frame for a moment before pressing Play; the prefetch queue gets that long.
    await sleep(2000)
    const memory = win.performance.memory
    const samples = []
    const sample = () => samples.push({ decoded: engine.metrics().decodedBytes, heap: memory?.usedJSHeapSize ?? null })
    engine.reset()
    engine.send({ type: "PLAY" })
    const timer = setInterval(sample, 1000)
    const deadline = performance.now() + stopAt + 30_000
    for (;;) {
      const { at, tag } = engine.position()
      progress(`${name}: ${(at / 1000).toFixed(0)} of ${(stopAt / 1000).toFixed(0)} s`)
      if (tag === "ended" || tag === "paused" || at >= stopAt || performance.now() > deadline) break
      await sleep(250)
    }
    clearInterval(timer)
    sample()
    const end = engine.position()
    if (end.tag === "playing") engine.send({ type: "PAUSE" })
    return analyse(engine, samples, end, stopAt)
  })
}

function analyse(engine, samples, end, stopAt) {
  const transport = engine.transport()
  const played = transport.find((t) => t.type === "play")
  const stopped = transport.findLast((t) => t.type !== "play")
  const from = played?.ts ?? 0
  const to = stopped?.ts ?? Infinity
  const frames = engine.presented().filter((f) => f.ts >= from && f.ts <= to)
  // The seams: how long after the playhead reached each frame the stage first drew toward it. A late draw or a still
  // that was not there shows as a long gap.
  const gaps = []
  let prev = null
  const sources = {}
  for (const f of frames) {
    sources[f.source] = (sources[f.source] ?? 0) + 1
    if (prev && f.shown === prev.shown) continue
    if (prev) gaps.push(Math.max(0, f.requested - f.shown))
    prev = f
  }
  const staleMs = Math.max(0, ...gaps)
  const sorted = [...gaps].sort((a, b) => a - b)
  const m = engine.metrics()
  const decodedMb = mb(Math.max(0, ...samples.map((s) => s.decoded)))
  const heaps = samples.map((s) => s.heap).filter((h) => h !== null)
  const heapMb = heaps.length ? mb(Math.max(...heaps)) : null
  const longGaps = gaps.filter((g) => g > SEAM_GAP_MS).length
  return {
    refused: end.tag === "paused" && end.at < stopAt,
    endedAt: Math.round(end.at),
    playedMs: Math.round(to - from),
    frames: frames.length,
    sources,
    stall: { underruns: m.underruns, pass: m.underruns === 0 },
    seam: {
      maxGapMs: Math.round((sorted.at(-1) ?? 0) * 10) / 10,
      p95GapMs: Math.round((sorted[Math.floor(sorted.length * 0.95)] ?? 0) * 10) / 10,
      gapsOver62ms: longGaps,
      blank: m.blank,
      maxStaleMs: Math.round(staleMs),
      pass: longGaps === 0 && m.blank === 0,
    },
    memory: {
      decodedMb,
      heapMb,
      contextLosses: m.contextLosses,
      pass: touch ? decodedMb <= MEMORY_MB.touch && m.contextLosses === 0 : (heapMb ?? 0) <= MEMORY_MB.desktop,
    },
    dropped: m.dropped,
  }
}

const quantile = (xs, q) => {
  const sorted = [...xs].sort((a, b) => a - b)
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : 0
}
const round1 = (x) => Math.round(x * 10) / 10

// The crossfades during playback, over ten rounds or ?rounds=N. The first pass times every frame presented during a
// crossfade; the second reads each one's mean luminance from the stage, which costs a readback a frame, against the
// stills either side.
async function fade(view, name) {
  if (!view) return { skipped: "view not in this build" }
  return inEditor(view, async (engine, win) => {
    const starts = startsOf(engine)
    const rounds = Math.min(starts.length - 1, ROUNDS > 0 ? ROUNDS : 10)
    // Through the crossfade into the round after the last.
    const stopAt = starts[rounds] + 2 * fadeMs()
    const frame = () => new Promise((r) => win.requestAnimationFrame(r))
    const luma = () => {
      const c = engine.capture(4)
      if (!c) return null
      let sum = 0
      for (let i = 0; i < c.data.length; i += 4) sum += 0.2126 * c.data[i] + 0.7152 * c.data[i + 1] + 0.0722 * c.data[i + 2]
      return sum / (c.data.length / 4) / 255
    }
    const playTo = async (pass, each) => {
      engine.send({ type: "TAP", to: 1 })
      await waitFor(() => engine.position().tag === "paused" && engine.presented().at(-1)?.source === "still", 30_000, "frame 01")
      await sleep(1000)
      engine.reset()
      engine.send({ type: "PLAY" })
      const deadline = performance.now() + stopAt + 30_000
      for (;;) {
        const { at, tag } = engine.position()
        progress(`${name}: ${pass}, ${(at / 1000).toFixed(1)} of ${(stopAt / 1000).toFixed(1)} s`)
        if (tag !== "playing" || at >= stopAt || performance.now() > deadline) break
        each?.()
        await frame()
      }
      engine.send({ type: "PAUSE" })
    }

    await sleep(2000)
    await playTo("timing")
    const frames = engine.presented()
    const gaps = []
    for (let i = 1; i < frames.length; i++) if (frames[i].source === "blend" || frames[i - 1].source === "blend") gaps.push(frames[i].ts - frames[i - 1].ts)
    const blank = engine.metrics().blank

    // Each frame's luminance, with the share of the frame it heads to, and the stills' own luminance at rest.
    const reads = []
    await playTo("luminance", () => {
      const f = engine.presented().at(-1)
      const l = f && luma()
      if (l !== null && f) reads.push({ source: f.source, layers: f.layers, luma: l })
    })
    const still = new Map()
    for (const r of reads) if (r.source === "still") still.set(r.layers[0].round, r.luma)
    const off = []
    for (const r of reads) {
      if (r.source !== "blend") continue
      const ends = r.layers.map((l) => still.get(l.round))
      if (ends.some((e) => e === undefined)) continue
      const low = Math.min(...ends) - FADE_LUMA
      const high = Math.max(...ends) + FADE_LUMA
      if (r.luma < low || r.luma > high) off.push({ layers: r.layers, luma: round1(r.luma * 1000) / 1000, low: round1(low * 1000) / 1000, high: round1(high * 1000) / 1000 })
    }
    const sorted = [...gaps].sort((a, b) => a - b)
    const result = {
      rounds,
      fadeFrames: gaps.length,
      maxGapMs: round1(sorted.at(-1) ?? 0),
      p95GapMs: round1(quantile(gaps, 0.95)),
      gapsOver25ms: gaps.filter((g) => g > FADE_GAP_MS).length,
      blank,
      lumaFrames: reads.filter((r) => r.source === "blend").length,
      lumaOff: off.length,
      off: off.slice(0, 10),
    }
    result.pass = result.gapsOver25ms === 0 && blank === 0 && off.length === 0
    return result
  })
}

// tap-scrub, drag-scrub and settle, on the demo timelines (TL7): the strip on desktops and the reel on touch. Taps and
// drags go to the engine as the strip sends them; the wheel and the reel's scroll go through the page's own DOM, so the
// idle timer and the reel's ownership are in the measurement.
async function scrub(view, name) {
  if (!view) return { skipped: "view not in this build" }
  const page = touch ? "/demo/reel/" : "/demo/"
  return inEditor(view, async (engine, win) => {
    if (!win.document.querySelector("[data-demo]")) return { skipped: "the demo pages are not in this build" }
    const starts = startsOf(engine)
    const frames = starts.length
    // A frame drawn within 1/24 s of the input's playhead counts as answering it.
    const toleranceMs = 1000 / 24
    const atAxis = (axis) => {
      const a = Math.min(frames - 1, Math.max(0, axis))
      const r = Math.min(frames - 2, Math.floor(a))
      return starts[r] + (a - r) * (starts[r + 1] - starts[r])
    }
    const limit = touch ? SCRUB_LIMIT.touch : SCRUB_LIMIT.desktop
    const now = () => win.performance.now()
    const frame = () => new Promise((r) => win.requestAnimationFrame(r))
    const landed = () => {
      const f = engine.presented().at(-1)
      return engine.position().tag === "paused" && f?.source === "still" && starts.includes(f.shown) ? f : null
    }
    const settle = () => waitFor(landed, 30_000, "the settle")

    // Distinct frames per second, and the longest a frame stayed up, between two clock times.
    const motion = (from, to) => {
      const shown = engine.presented().filter((f) => f.ts >= from && f.ts <= to)
      let distinct = 0
      let hold = 0
      let prev = null
      for (const f of shown) {
        if (prev && f.shown === prev.shown) continue
        if (prev) hold = Math.max(hold, f.ts - prev.ts)
        distinct++
        prev = f
      }
      return { fps: to > from ? (distinct / (to - from)) * 1000 : 0, holdMs: hold, shown }
    }

    // 20 random taps from wherever the last one landed.
    const taps = []
    let seed = 7
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    let at = 1
    for (let i = 0; i < 20; i++) {
      progress(`${name}: tap ${i + 1} of 20`)
      let to = at
      while (to === at) to = 1 + Math.floor(rand() * frames)
      const target = starts[to - 1]
      const from = engine.position().at
      engine.reset()
      const t0 = now()
      engine.send({ type: "TAP", to })
      const end = await settle()
      const ran = engine.transport()
      const ranMs = (ran.find((t) => t.type === "scrub-end")?.ts ?? end.ts) - (ran.find((t) => t.type === "scrub-start")?.ts ?? t0)
      const m = motion(t0, end.ts)
      const first = m.shown.find((f) => Math.abs(f.shown - target) < Math.abs(from - target))
      taps.push({ to, firstMs: first ? first.ts - t0 : Infinity, fps: m.fps, holdMs: m.holdMs, lateMs: end.ts - t0 - ranMs, on: end.shown === target })
      at = to
    }
    const tap = {
      taps: taps.length,
      firstFrameP95Ms: round1(quantile(taps.map((t) => t.firstMs), 0.95)),
      minFps: round1(Math.min(...taps.map((t) => t.fps))),
      maxHoldMs: round1(Math.max(...taps.map((t) => t.holdMs))),
      late: taps.filter((t) => t.lateMs > 100).length,
      offTarget: taps.filter((t) => !t.on).length,
      runs: taps.map((t) => ({ ...t, firstMs: round1(t.firstMs), fps: round1(t.fps), holdMs: round1(t.holdMs), lateMs: round1(t.lateMs) })),
    }
    tap.pass = tap.firstFrameP95Ms <= limit.firstMs && tap.minFps >= limit.fps && tap.maxHoldMs <= 100 && tap.late === 0 && tap.offTarget === 0

    // A live scrub that moves `axesPerSecond` frames a second from `fromAxis`, one input per display frame.
    const sweep = async (kind, fromAxis, toAxis, axesPerSecond) => {
      progress(`${name}: ${kind} ${fromAxis}→${toAxis}`)
      // A real drag or skim starts under the pointer, so the jump from the last tap to the start is left uncounted.
      if (kind === "drag") engine.send({ type: "SCRUB_START", via: "drag" })
      engine.send(kind === "drag" ? { type: "SCRUB_MOVE", at: atAxis(fromAxis) } : { type: "SKIM", at: atAxis(fromAxis) })
      await sleep(500)
      engine.reset()
      const inputs = []
      const t0 = now()
      for (;;) {
        const axis = Math.min(toAxis, fromAxis + ((now() - t0) / 1000) * axesPerSecond)
        const at = atAxis(axis)
        inputs.push({ at, ts: now() })
        engine.send(kind === "drag" ? { type: "SCRUB_MOVE", at } : { type: "SKIM", at })
        if (axis >= toAxis) break
        await frame()
      }
      await sleep(200)
      const t1 = now()
      const presented = engine.presented()
      const delays = inputs.map((input, i) => {
        const later = new Set(inputs.slice(i).map((x) => x.at))
        const f = presented.find((f) => f.ts >= input.ts && later.has(f.requested) && Math.abs(f.shown - f.requested) <= toleranceMs)
        return f ? f.ts - input.ts : Infinity
      })
      const m = motion(t0, inputs.at(-1).ts)
      const run = {
        inputs: inputs.length,
        p95DelayMs: round1(quantile(delays, 0.95)),
        fps: round1(m.fps),
        thumbShare: Math.round((m.shown.filter((f) => f.source === "thumb").length / Math.max(1, m.shown.length)) * 100) / 100,
        blank: engine.metrics().blank,
      }
      return { run, t1 }
    }
    const slow = await sweep("drag", 10.2, 18.2, 4)
    progress(`${name}: drag release`)
    engine.reset()
    const released = now()
    engine.send({ type: "SCRUB_END" })
    const dragSettle = (await settle()).ts - released
    const fast = await sweep("drag", 0, frames - 1, frames - 1)
    engine.send({ type: "SCRUB_END" })
    await settle()
    const skim = await sweep("skim", 0, frames - 1, (frames - 1) / 2)
    engine.send({ type: "SKIM_LEAVE" })
    await sleep(1500)
    const drag = { slow: slow.run, fast: fast.run, skim: skim.run }
    drag.pass =
      [slow.run, fast.run, skim.run].every((r) => r.p95DelayMs <= limit.delayMs && r.blank === 0) && slow.run.fps >= limit.fps && slow.run.thumbShare <= 0.1

    // The wheel over the strip, or the reel's own scroll on touch, then the idle timer and the settle. It starts at
    // frame 20, so it has room to move forward. Beside the reel the Slider stays in the page, hidden, for keys.
    engine.send({ type: "TAP", to: 20 })
    await settle()
    const doc = win.document
    const strip = doc.querySelector('[data-part="strip"]')
    const reel = doc.querySelector('[data-part="reel-scroller"]')
    const target = strip ?? reel
    const box = target.getBoundingClientRect()
    const point = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, bubbles: true, cancelable: true }
    engine.reset()
    let last = now()
    for (let i = 0; i < 12; i++) {
      progress(`${name}: wheel ${i + 1} of 12`)
      target.dispatchEvent(new win.WheelEvent("wheel", { ...point, deltaX: 0, deltaY: 37, deltaMode: 0 }))
      // Whole tiles, since a snapping scroller pulls a programmatic scroll back to the nearest one.
      if (!strip) reel.scrollLeft += reel.querySelector("[data-tile]").getBoundingClientRect().width
      last = now()
      await frame()
    }
    const wheelEnd = await settle()
    const settleResult = { idleMs: idleMs(), dragMs: round1(dragSettle), wheelMs: round1(wheelEnd.ts - last) }
    settleResult.pass = Math.max(settleResult.dragMs, settleResult.wheelMs) - settleResult.idleMs <= limit.settleMs
    return { tap, drag, settle: settleResult }
  }, page)
}

// step and shuttle. Fifty steps, 25 forward and 25 back, each timed from the input to the first frame presented at its
// target. Then a 2 s shuttle each way from the middle, which ramps through 4× on its way to shuttle.maxRate.
async function transport(view, name) {
  if (!view) return { skipped: "view not in this build" }
  return inEditor(view, async (engine, win) => {
    const starts = startsOf(engine)
    const now = () => win.performance.now()
    const settle = (at) =>
      waitFor(
        () => {
          const f = engine.presented().at(-1)
          return engine.position().tag === "paused" && f?.source === "still" && f.shown === at ? f : null
        },
        30_000,
        `the still at ${at}`,
      )

    engine.send({ type: "TAP", to: 13 })
    await settle(starts[12])
    const steps = []
    const each = ROUNDS > 0 ? Math.min(ROUNDS, 25) : 25
    let r = 13
    for (let i = 0; i < 2 * each; i++) {
      progress(`${name}: step ${i + 1} of ${2 * each}`)
      const dir = i < each ? 1 : -1
      r += dir
      const target = starts[r - 1]
      engine.reset()
      const t0 = now()
      engine.send({ type: "STEP", dir })
      const end = await settle(target)
      const first = engine.presented().find((f) => f.shown === target)
      // A frame carries its clock tick's time, which can fall a little before the send that drew it.
      // A blank draw means neither the frame's still nor its thumb was in memory, so the last picture stayed up.
      steps.push({ ms: Math.max(0, first.ts - t0), stillMs: Math.max(0, end.ts - t0), source: first.source, waited: engine.metrics().blank > 0 })
    }
    const stepLimit = touch ? STEP_MS.touch : STEP_MS.desktop
    const step = {
      steps: steps.length,
      p95Ms: round1(quantile(steps.map((s) => s.ms), 0.95)),
      maxMs: round1(Math.max(...steps.map((s) => s.ms))),
      thumbs: steps.filter((s) => s.source === "thumb").length,
      unloaded: steps.filter((s) => s.waited).length,
      maxStillMs: round1(Math.max(...steps.map((s) => s.stillMs))),
      lateStill: steps.filter((s) => s.stillMs > fadeMs() + 50).length,
    }
    step.pass = step.p95Ms <= stepLimit && step.lateStill === 0

    // How long ago, in wall time, the playhead left the frame a presented frame shows; 0 while it is still on it.
    const ageOf = (frames, f, dir) => {
      const i = starts.indexOf(f.shown)
      const end = starts[i + 1] ?? Infinity
      const left = frames.find((p) => (dir > 0 ? p.requested >= end : p.requested < f.shown))
      return left && left.ts <= f.ts ? f.ts - left.ts : 0
    }
    const hold = async (dir) => {
      progress(`${name}: shuttle ${dir > 0 ? "forward" : "back"}`)
      engine.send({ type: "TAP", to: 25 })
      await settle(starts[24])
      engine.reset()
      engine.send({ type: "SHUTTLE_START", dir })
      await sleep(2000)
      const to = now()
      engine.send({ type: "SHUTTLE_END" })
      // The release settles onto a frame, and scrub-end marks the landing.
      const landing = await waitFor(() => engine.transport().find((t) => t.type === "scrub-end"), 30_000, "the landing")
      const end = await settle(landing.at)
      const ran = engine.transport()
      const from = ran.find((t) => t.type === "scrub-start").ts
      const frames = engine.presented().filter((f) => f.ts >= from && f.ts <= to)
      const run = {
        ms: Math.round(to - from),
        travelledMs: Math.round(Math.abs(frames.at(-1).requested - frames[0].requested)),
        maxRate: Math.max(...ran.filter((t) => t.type === "scrub-start" || t.type === "rate").map((t) => Math.abs(t.rate))),
        // Presented frames a second: stills hold, so the stage draws every display frame it is moving.
        fps: round1((frames.length / (to - from)) * 1000),
        maxAgeMs: round1(Math.max(...frames.map((f) => ageOf(frames, f, dir)))),
        maxStaleMs: Math.round(Math.max(...frames.map((f) => Math.abs(f.requested - f.shown)))),
        thumbShare: Math.round((frames.filter((f) => f.source === "thumb").length / Math.max(1, frames.length)) * 100) / 100,
        blank: engine.metrics().blank,
        landedMs: round1(end.ts - to),
      }
      run.pass = run.fps >= SHUTTLE_LIMIT.fps && run.maxAgeMs <= SHUTTLE_LIMIT.ageMs && run.blank === 0
      return run
    }
    const forward = await hold(1)
    const back = await hold(-1)
    return { step, shuttle: { forward, back, pass: forward.pass && back.pass } }
  })
}

const SCENARIOS = {
  webgl: async () => webgl(),
  play: async (v) => play(v, "play"),
  fade: async (v) => fade(v, "fade"),
  scrub: async (v) => scrub(v, "scrub"),
  transport: async (v) => transport(v, "transport"),
}

async function run() {
  busy = true
  $("run").disabled = true
  $("copy").disabled = true
  result.started = new Date().toISOString()
  result.scenarios = {}
  const lock = await navigator.wakeLock?.request("screen").catch(() => null)
  try {
    const v = await firstView()
    for (const [name, scenario] of Object.entries(SCENARIOS)) {
      if (ONLY ? !ONLY.includes(name) : name === "scrub") continue
      status(`Running ${name}…`)
      sessionStorage.setItem(RUNNING, name)
      try {
        result.scenarios[name] = await scenario(v)
      } catch (e) {
        result.scenarios[name] = { error: String(e?.stack ?? e) }
      }
      render()
    }
  } finally {
    sessionStorage.removeItem(RUNNING)
    await lock?.release().catch(() => {})
    result.finished = new Date().toISOString()
    busy = false
    recordViewport()
    render()
    status("Done.")
    $("run").disabled = false
    $("copy").disabled = false
    window.__probe = { done: true, result }
  }
}

$("run").addEventListener("click", run)
$("copy").addEventListener("click", async () => {
  const text = JSON.stringify(result, null, 2)
  try {
    await navigator.clipboard.writeText(text)
    status("Copied.")
  } catch {
    getSelection()?.selectAllChildren($("out"))
    status("Selected; copy it from the menu.")
  }
})

recordViewport()
if (result.reloadedDuringRun) status(`The page reloaded during ${result.reloadedDuringRun}. Run again; the reload is recorded.`)
if (params.get("auto") === "1") run()

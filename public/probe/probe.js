// The device probe. It runs every scenario on the device it is opened on and prints one JSON result, headed by the
// user agent, the OS version and the viewport in each orientation. It is plain JavaScript served as is, so every
// preview has it without a build, and the @perf specs drive this same page.
//
// ?only=play-image,play-video runs some scenarios, ?rounds=N plays N rounds instead of the whole timeline and steps N
// frames each way instead of 25, and ?auto=1 runs on load. window.__probe holds { done, result } for Playwright.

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
// `settle` allows its limit on top of scrub.idleMs: this origin's saved value, else the default in src/settings/defaults.json.
const idleMs = () => JSON.parse(localStorage.getItem("hk-maxxing:settings") ?? "{}").values?.["scrub.idleMs"] ?? 120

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

function osVersion(ua) {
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

async function views() {
  const registry = await (await fetch("/media/registry.json", { cache: "no-cache" })).json()
  const image = registry.views.find((v) => v.V_Mode === "image")
  const video = registry.views.find((v) => v.V_Key === "test.synthetic") ?? registry.views.find((v) => v.V_Mode === "video")
  const load = async (entry) => entry && { key: entry.V_Key, manifest: await (await fetch(`/media/${entry.V_Manifest}`)).json() }
  return { image: await load(image), video: await load(video) }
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

const CODE_BLOCKS = 16
const FRAME_BITS = 10
// The synthetic clips' frame code: 16 blocks across the bottom rows, 6 bits of clip then 10 bits of frame.
function readFrameCode(data, width, height) {
  let value = 0
  for (let i = 0; i < CODE_BLOCKS; i++) {
    const x0 = Math.round((i * width) / CODE_BLOCKS)
    const x1 = Math.round(((i + 1) * width) / CODE_BLOCKS)
    const inset = Math.floor((x1 - x0) / 4)
    let sum = 0
    let n = 0
    for (let y = height - 6; y < height - 2; y++)
      for (let x = x0 + inset; x < x1 - inset; x++) {
        const p = (y * width + x) * 4
        sum += (data[p] + data[p + 1] + data[p + 2]) / 3
        n++
      }
    value = value * 2 + (sum / n > 127 ? 1 : 0)
  }
  return { clip: Math.floor(value / 2 ** FRAME_BITS), frame: value % 2 ** FRAME_BITS }
}

// A media event, or an error after a while, so one stuck decoder cannot hold up the run.
const event = (v, name) =>
  new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error(`no ${name} in 15 s`)), 15_000)
    v.addEventListener(name, () => (clearTimeout(timer), ok()), { once: true })
    v.addEventListener("error", () => (clearTimeout(timer), fail(new Error(v.error?.message || `media error ${v.error?.code}`))), { once: true })
  })
const loaded = (v) => event(v, "loadeddata")

// Whether a <video> loads the clip from a Blob's URL, as the engine's S1 source does before it falls back to HTTP.
async function loadsFromBlob(host, src) {
  const v = document.createElement("video")
  Object.assign(v, { muted: true, playsInline: true, preload: "auto" })
  host.append(v)
  let url = null
  try {
    url = URL.createObjectURL(await (await fetch(src)).blob())
    v.src = url
    await loaded(v)
    return "ok"
  } catch (e) {
    return String(e)
  } finally {
    v.removeAttribute("src")
    v.load()
    v.remove()
    if (url) URL.revokeObjectURL(url)
  }
}

// Three clips decoded in plain <video> elements: time to the first frame, whether a mid-clip seek shows the frame
// asked for, and whether the clip also loads from a Blob's URL.
async function decoders(video) {
  const types = {
    h264High: 'video/mp4; codecs="avc1.640028"',
    h264Main: 'video/mp4; codecs="avc1.4d401f"',
    hevc: 'video/mp4; codecs="hvc1.1.6.L93.B0"',
    vp9: 'video/mp4; codecs="vp09.00.10.08"',
    av1: 'video/mp4; codecs="av01.0.05M.08"',
  }
  const el = document.createElement("video")
  const canPlay = Object.fromEntries(Object.entries(types).map(([k, t]) => [k, el.canPlayType(t)]))
  const out = { canPlay, clips: [] }
  if (!video) return { ...out, skipped: "no video view in this build" }
  const clip = video.manifest.transitions.find((t) => t.T_Clip)?.T_Clip
  if (clip && navigator.mediaCapabilities)
    out.decodingInfo = await navigator.mediaCapabilities
      .decodingInfo({ type: "file", video: { contentType: types.h264High, width: clip.C_W, height: clip.C_H, bitrate: 4e6, framerate: clip.C_Fps } })
      .then(({ supported, smooth, powerEfficient }) => ({ supported, smooth, powerEfficient }))
      .catch((e) => ({ error: String(e) }))
  // Two pixels behind the page, as the engine holds its videos.
  const host = document.createElement("div")
  Object.assign(host.style, { position: "fixed", left: "0", top: "0", width: "2px", height: "2px", overflow: "hidden", zIndex: "-1" })
  document.body.append(host)
  for (const t of video.manifest.transitions.filter((t) => t.T_Clip).slice(0, 3)) {
    const c = t.T_Clip
    const v = document.createElement("video")
    Object.assign(v, { muted: true, playsInline: true, preload: "auto" })
    host.append(v)
    const t0 = performance.now()
    try {
      v.src = `/media/${c.C_Src.fwd}`
      await loaded(v)
      const firstFrameMs = Math.round(performance.now() - t0)
      const want = Math.floor(c.C_Frames / 2)
      v.currentTime = (want + 0.5) / c.C_Fps
      await event(v, "seeked")
      const canvas = Object.assign(document.createElement("canvas"), { width: v.videoWidth, height: v.videoHeight })
      const ctx = canvas.getContext("2d", { willReadFrequently: true })
      const read = () => {
        ctx.drawImage(v, 0, 0)
        const rows = ctx.getImageData(0, v.videoHeight - 8, v.videoWidth, 8)
        return readFrameCode(rows.data, rows.width, rows.height)
      }
      // Some decoders fire `seeked` before the new frame paints; the engine uploads at `seeked`.
      const atSeeked = read()
      await sleep(250)
      const code = read()
      const blob = await loadsFromBlob(host, `/media/${c.C_Src.fwd}`)
      out.clips.push({
        clip: t.T_From,
        firstFrameMs,
        size: `${v.videoWidth}x${v.videoHeight}`,
        seekFrame: want,
        frameAtSeeked: atSeeked.frame,
        shownFrame: code.frame,
        codeClip: code.clip,
        blob,
      })
    } catch (e) {
      out.clips.push({ clip: t.T_From, error: String(e) })
    } finally {
      v.removeAttribute("src")
      v.load()
      v.remove()
    }
  }
  host.remove()
  return out
}

// Range requests, which Safari needs to play a clip from a URL.
async function range(video) {
  const src = video?.manifest.transitions.find((t) => t.T_Clip)?.T_Clip.C_Src.fwd
  if (!src) return { skipped: "no video view in this build" }
  const res = await fetch(`/media/${src}`, { headers: { Range: "bytes=0-1023" }, cache: "no-store" })
  const body = await res.arrayBuffer()
  return { status: res.status, contentRange: res.headers.get("content-range"), acceptRanges: res.headers.get("accept-ranges"), bytes: body.byteLength, pass: res.status === 206 && body.byteLength === 1024 }
}

const startsOf = (manifest) => {
  const starts = [0]
  for (const t of manifest.transitions) starts.push(starts.at(-1) + t.T_Ms)
  return starts
}

// The editor inside a same-origin frame filling the viewport, driven through the engine's probe hook.
async function inEditor(view, use) {
  const frame = Object.assign(document.createElement("iframe"), { className: "editor", src: `/?v=${encodeURIComponent(view.key)}&intro=skip`, title: "Editor" })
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

// Mid-transition frames drawn from the engine's own <video> elements, read back from the stage by their frame codes.
async function frames(view) {
  if (!view) return { skipped: "no video view in this build" }
  const starts = startsOf(view.manifest)
  return inEditor(view, async (engine) => {
    const clips = []
    for (const [r, frame] of [
      [2, 17],
      [10, 30],
      [30, 101],
    ]) {
      const fps = view.manifest.transitions[r - 1]?.T_Clip?.C_Fps
      if (!fps) continue
      progress(`frames: round ${r}`)
      const at = starts[r - 1] + ((frame + 0.5) * 1000) / fps
      const t0 = performance.now()
      engine.send({ type: "SCRUB_START", via: "drag" })
      engine.send({ type: "SCRUB_MOVE", at })
      const shown = await waitFor(
        () => {
          const p = engine.presented().at(-1)
          return p?.source === "video" && p.requested === at && Math.abs(p.shown - at) <= 500 / fps
        },
        30_000,
        `round ${r} frame ${frame}`,
      )
        .then(() => engine.capture(8))
        .then((c) => (c ? readFrameCode(c.data, c.width, c.height) : null))
        .catch((e) => String(e))
      engine.send({ type: "SCRUB_END" })
      clips.push({ round: r, frame, ms: Math.round(performance.now() - t0), shown, pass: shown?.clip === r && shown?.frame === frame })
    }
    return { clips, pass: clips.every((c) => c.pass) }
  })
}

// One play in the editor.
async function play(view, name) {
  if (!view) return { skipped: "view not in this build" }
  const starts = startsOf(view.manifest)
  const total = starts.at(-1)
  const stopAt = ROUNDS > 0 && ROUNDS < starts.length - 1 ? starts[ROUNDS] : total
  return inEditor(view, async (engine, win) => {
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
  // Gaps between distinct frames: a held video frame or a missed draw shows as a long gap.
  const gaps = []
  let prev = null
  let staleMs = 0
  const sources = {}
  for (const f of frames) {
    sources[f.source] = (sources[f.source] ?? 0) + 1
    staleMs = Math.max(staleMs, Math.abs(f.requested - f.shown))
    if (prev && f.shown === prev.shown) continue
    if (prev) gaps.push(f.ts - prev.ts)
    prev = f
  }
  const sorted = [...gaps].sort((a, b) => a - b)
  const m = engine.metrics()
  const decodedMb = mb(Math.max(0, ...samples.map((s) => s.decoded)))
  const heaps = samples.map((s) => s.heap).filter((h) => h !== null)
  const heapMb = heaps.length ? mb(Math.max(...heaps)) : null
  const stall = m.waiting + m.stalled + m.underruns
  const longGaps = gaps.filter((g) => g > SEAM_GAP_MS).length
  return {
    refused: end.tag === "paused" && end.at < stopAt,
    endedAt: Math.round(end.at),
    playedMs: Math.round(to - from),
    frames: frames.length,
    sources,
    stall: { waiting: m.waiting, stalled: m.stalled, underruns: m.underruns, pass: stall === 0 },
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
    refusedBlobs: m.refusedBlobs,
  }
}

const quantile = (xs, q) => {
  const sorted = [...xs].sort((a, b) => a - b)
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : 0
}
const round1 = (x) => Math.round(x * 10) / 10

// tap-scrub, drag-scrub and settle. Taps and drags go to the engine as the strip sends them; the wheel and the reel's
// scroll go through the editor's own DOM, so the idle timer and the reel's ownership are in the measurement.
async function scrub(view, name) {
  if (!view) return { skipped: "view not in this build" }
  const starts = startsOf(view.manifest)
  const frames = starts.length
  const fps = view.manifest.transitions.find((t) => t.T_Clip)?.T_Clip.C_Fps ?? 24
  const atAxis = (axis) => {
    const a = Math.min(frames - 1, Math.max(0, axis))
    const r = Math.min(frames - 2, Math.floor(a))
    return starts[r] + (a - r) * (starts[r + 1] - starts[r])
  }
  const limit = touch ? SCRUB_LIMIT.touch : SCRUB_LIMIT.desktop
  return inEditor(view, async (engine, win) => {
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
      const tolerance = 1000 / fps
      const delays = inputs.map((input, i) => {
        const later = new Set(inputs.slice(i).map((x) => x.at))
        const f = presented.find((f) => f.ts >= input.ts && later.has(f.requested) && Math.abs(f.shown - f.requested) <= tolerance)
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
    // frame 20, so it has room to move forward. In reel mode the Slider stays in the page, hidden, for keys.
    engine.send({ type: "TAP", to: 20 })
    await settle()
    const doc = win.document
    const reelMode = doc.querySelector('[data-part="timeline"]')?.getAttribute("data-mode") === "reel"
    const strip = reelMode ? null : doc.querySelector('[data-part="strip"]')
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
  })
}

// step and shuttle. Fifty steps, 25 forward and 25 back, each timed from the input to the first frame presented at its
// target. Then a 2 s shuttle each way from the middle, which ramps through 4× on its way to shuttle.maxRate.
async function transport(view, name) {
  if (!view) return { skipped: "view not in this build" }
  const starts = startsOf(view.manifest)
  return inEditor(view, async (engine, win) => {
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
      await settle(target)
      const first = engine.presented().find((f) => f.shown === target)
      // A frame carries its clock tick's time, which can fall a little before the send that drew it.
      // A blank draw means neither the frame's still nor its thumb was in memory, so the last picture stayed up.
      steps.push({ ms: Math.max(0, first.ts - t0), source: first.source, waited: engine.metrics().blank > 0 })
    }
    const stepLimit = touch ? STEP_MS.touch : STEP_MS.desktop
    const step = {
      steps: steps.length,
      p95Ms: round1(quantile(steps.map((s) => s.ms), 0.95)),
      maxMs: round1(Math.max(...steps.map((s) => s.ms))),
      thumbs: steps.filter((s) => s.source === "thumb").length,
      unloaded: steps.filter((s) => s.waited).length,
    }
    step.pass = step.p95Ms <= stepLimit

    // How long ago, in wall time, the playhead was where a presented frame shows.
    const ageOf = (frames, f, dir) => {
      const reached = frames.find((p) => (dir > 0 ? p.requested >= f.shown : p.requested <= f.shown))
      return reached ? Math.max(0, f.ts - reached.ts) : f.ts - frames[0].ts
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
      let distinct = 0
      let prev = null
      for (const f of frames) {
        if (prev && f.shown === prev.shown) continue
        distinct++
        prev = f
      }
      const run = {
        ms: Math.round(to - from),
        travelledMs: Math.round(Math.abs(frames.at(-1).requested - frames[0].requested)),
        maxRate: Math.max(...ran.filter((t) => t.type === "scrub-start" || t.type === "rate").map((t) => Math.abs(t.rate))),
        fps: round1((distinct / (to - from)) * 1000),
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
  decoders: async (v) => decoders(v.video),
  range: async (v) => range(v.video),
  frames: async (v) => frames(v.video),
  "play-image": async (v) => play(v.image, "image"),
  "play-video": async (v) => play(v.video, "video"),
  "scrub-image": async (v) => scrub(v.image, "scrub image"),
  "scrub-video": async (v) => scrub(v.video, "scrub video"),
  "transport-image": async (v) => transport(v.image, "transport image"),
  "transport-video": async (v) => transport(v.video, "transport video"),
}

async function run() {
  busy = true
  $("run").disabled = true
  $("copy").disabled = true
  result.started = new Date().toISOString()
  result.scenarios = {}
  const lock = await navigator.wakeLock?.request("screen").catch(() => null)
  try {
    const v = await views()
    for (const [name, scenario] of Object.entries(SCENARIOS)) {
      if (ONLY && !ONLY.includes(name)) continue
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

// The zoom page, /probe/#zoom (ZM1, ZM7). It boxes one region of the editor at a time, asks for a pinch and a double
// tap inside the box, and records visualViewport.scale, which must stay 1 everywhere: only the media zooms. The editor
// runs in a frame filling the viewport, and a pinch or double tap anywhere in it would zoom this page, so this page's
// own visual viewport is the one read. Gestures are seen through passive listeners, which change nothing.
// window.__zoomProbe holds { done, result, step } for Playwright.

import { osVersion } from "./probe.js"

const ZOOM = location.hash === "#zoom"
addEventListener("hashchange", () => location.reload())

// A box nobody tried in this long is recorded untried, and the page moves on.
const STEP_MS = 30_000
// After both gestures, before the next box, so the last one finishes where it was asked for.
const SETTLE_MS = 800
const DOUBLE_TAP_MS = 350
const TAP_SLOP_PX = 24
const BOX_PX = 96
// In the order a finger hits them: a region inside another counts as itself.
const REGIONS = [
  { name: "stage", selector: '[data-region="stage"]' },
  { name: "wheel row", selector: '[data-region="timeline"]' },
  { name: "toolbar", selector: '[data-part="toolbar"]' },
  { name: "top bar", selector: '[data-region="top"]' },
  { name: "panel card", selector: '[data-part="panel-card"]' },
  { name: "player card", selector: '[data-part="player-card"]' },
  { name: "sheet", selector: '[data-part="sheet-peek"], [data-part="panel-sheet"]' },
]
// The sheet goes last, as a double tap on it may raise it over the rest.
const ORDER = ["top bar", "stage", "wheel row", "toolbar", "player card", "panel card", "gap", "sheet"]
const CONTROL = "button, a, input, select, textarea, [role=button], [role=slider], [role=tab], [role=option], [tabindex]"

const $ = (id) => document.getElementById(id)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const scale = () => window.visualViewport?.scale ?? 1

window.__zoomProbe = { done: false, result: null, step: null }

const regionOf = (el) => REGIONS.find((r) => el?.closest?.(r.selector))?.name ?? (el ? "gap" : null)

// A spot on the region's own surface, away from its controls when it has any such surface: the sample nearest the
// middle of them. A gap is any spot in the editor that no region covers.
function spotFor(doc, name) {
  const el = name === "gap" ? doc.body : doc.querySelector(REGIONS.find((r) => r.name === name).selector)
  if (!el) return null
  const rect = name === "gap" ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : el.getBoundingClientRect()
  const own = []
  for (let y = rect.top + 6; y < rect.bottom - 6; y += 12)
    for (let x = rect.left + 6; x < rect.right - 6; x += 12) {
      const hit = doc.elementFromPoint(x, y)
      if (hit && regionOf(hit) === name) own.push({ x, y, quiet: !hit.closest(CONTROL) })
    }
  const quiet = own.filter((p) => p.quiet)
  const pool = quiet.length ? quiet : own
  if (!pool.length) return null
  const mid = { x: pool.reduce((s, p) => s + p.x, 0) / pool.length, y: pool.reduce((s, p) => s + p.y, 0) / pool.length }
  const spot = pool.reduce((a, p) => (Math.hypot(p.x - mid.x, p.y - mid.y) < Math.hypot(a.x - mid.x, a.y - mid.y) ? p : a))
  return { x: Math.round(spot.x), y: Math.round(spot.y), rect: name === "gap" ? null : { x: rect.left, y: rect.top, w: rect.width, h: rect.height } }
}

function show(step, index, count) {
  const box = $("zoom-box")
  const half = BOX_PX / 2
  const r = step.spot.rect ?? { x: 0, y: 0, w: innerWidth, h: innerHeight }
  const left = Math.max(step.spot.x - half, r.x, 0)
  const top = Math.max(step.spot.y - half, r.y, 0)
  const right = Math.min(step.spot.x + half, r.x + r.w, innerWidth)
  const bottom = Math.min(step.spot.y + half, r.y + r.h, innerHeight)
  Object.assign(box.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` })
  box.hidden = false
  const area = $("zoom-area")
  area.hidden = !step.spot.rect
  if (step.spot.rect) Object.assign(area.style, { left: `${step.spot.rect.x}px`, top: `${step.spot.rect.y}px`, width: `${step.spot.rect.w}px`, height: `${step.spot.rect.h}px` })
  hint(step, index, count)
}

function hint(step, index, count) {
  const el = $("zoom-hint")
  el.classList.toggle("top", step.spot.y > innerHeight / 2)
  const todo = [step.pinches ? null : "pinch", step.doubleTaps ? null : "double tap"].filter(Boolean)
  const what = scale() > 1.001 ? "The page zoomed. Pinch it back out to go on." : todo.length ? `${todo.join(", then ")} inside the box` : "Done"
  const text = `${index + 1} of ${count}, ${step.region}: ${what}`
  if (el.textContent !== text) el.textContent = text
}

async function run() {
  $("zoom-start").disabled = true
  $("zoom-copy").disabled = true
  const lock = await navigator.wakeLock?.request("screen").catch(() => null)
  const result = {
    probe: "zoom",
    ua: navigator.userAgent,
    os: osVersion(navigator.userAgent),
    dpr: devicePixelRatio,
    touchPoints: navigator.maxTouchPoints,
    viewport: { innerWidth, innerHeight, orientation: matchMedia("(orientation: portrait)").matches ? "portrait" : "landscape" },
    layout: null,
    started: new Date().toISOString(),
    finished: null,
    steps: [],
    pass: false,
  }
  const frame = Object.assign(document.createElement("iframe"), { className: "editor", src: "/?intro=skip", title: "Editor" })
  document.body.append(frame)
  try {
    const win = await waitFor(() => frame.contentWindow?.__hkEngine && frame.contentWindow, 60_000, "the editor")
    await sleep(500)
    const doc = frame.contentDocument
    result.layout = doc.querySelector("[data-layout]")?.getAttribute("data-layout") ?? null
    const steps = ORDER.flatMap((region) => {
      const spot = spotFor(doc, region)
      return spot ? [{ region, spot, pinches: 0, doubleTaps: 0, spanningPinches: 0, gestureEvents: 0, maxScale: 1, maxFrameScale: 1 }] : []
    })
    let step = null
    let lastTap = null
    let press = null
    const listen = (type, fn) => win.addEventListener(type, fn, { capture: true, passive: true })
    listen("touchstart", (e) => {
      if (!step) return
      if (e.touches.length === 2) {
        const [a, b] = [...e.touches].map((t) => regionOf(t.target))
        if (a === step.region && b === step.region) step.pinches++
        else if (a === step.region || b === step.region) step.spanningPinches++
        press = null
      } else if (e.touches.length === 1) {
        const t = e.touches[0]
        press = { x: t.clientX, y: t.clientY, at: e.timeStamp, region: regionOf(t.target) }
      }
    })
    listen("touchend", (e) => {
      if (!step || !press || e.touches.length) return
      const t = e.changedTouches[0]
      const tap = e.timeStamp - press.at < 300 && Math.hypot(t.clientX - press.x, t.clientY - press.y) <= TAP_SLOP_PX && press.region === step.region
      const at = { x: t.clientX, y: t.clientY, t: e.timeStamp }
      if (tap && lastTap && at.t - lastTap.t <= DOUBLE_TAP_MS && Math.hypot(at.x - lastTap.x, at.y - lastTap.y) <= TAP_SLOP_PX) {
        step.doubleTaps++
        lastTap = null
      } else lastTap = tap ? at : null
      press = null
    })
    // WebKit's own pinch events, counted to tell a pinch it saw from one it never got.
    listen("gesturechange", () => step && step.gestureEvents++)

    for (const [i, s] of steps.entries()) {
      step = s
      lastTap = null
      window.__zoomProbe.step = { region: s.region, spot: { x: s.spot.x, y: s.spot.y }, index: i, count: steps.length }
      show(s, i, steps.length)
      const until = performance.now() + STEP_MS
      let doneAt = 0
      for (;;) {
        await new Promise(requestAnimationFrame)
        s.maxScale = Math.max(s.maxScale, scale())
        s.maxFrameScale = Math.max(s.maxFrameScale, win.visualViewport?.scale ?? 1)
        hint(s, i, steps.length)
        const done = s.pinches > 0 && s.doubleTaps > 0 && scale() <= 1.001
        if (done) doneAt ||= performance.now()
        else doneAt = 0
        if ((doneAt && performance.now() - doneAt > SETTLE_MS) || performance.now() > until) break
      }
      s.maxScale = Math.round(s.maxScale * 1000) / 1000
      s.maxFrameScale = Math.round(s.maxFrameScale * 1000) / 1000
      s.zoomed = s.maxScale > 1.001
      s.untried = [s.pinches ? null : "pinch", s.doubleTaps ? null : "double tap"].filter(Boolean)
    }
    step = null
    result.steps = steps
    result.pass = steps.length > 0 && steps.every((s) => !s.zoomed && !s.untried.length)
  } catch (e) {
    result.error = String(e?.stack ?? e)
  } finally {
    frame.remove()
    $("zoom-box").hidden = true
    $("zoom-area").hidden = true
    $("zoom-hint").textContent = ""
    await lock?.release().catch(() => {})
    result.finished = new Date().toISOString()
    $("zoom-out").textContent = JSON.stringify(result, null, 2)
    $("zoom-status").textContent = result.pass ? "Done: nothing but the media zoomed." : "Done. Copy the JSON and send it."
    $("zoom-start").disabled = false
    $("zoom-copy").disabled = false
    window.__zoomProbe = { done: true, result, step: null }
  }
}

async function waitFor(read, timeoutMs, what) {
  const until = performance.now() + timeoutMs
  for (;;) {
    const value = read()
    if (value) return value
    if (performance.now() > until) throw new Error(`timed out waiting for ${what}`)
    await sleep(50)
  }
}

if (ZOOM) {
  $("playback").hidden = true
  $("zoom").hidden = false
  document.title = "HK-Maxxing zoom probe"
  $("zoom-start").addEventListener("click", run)
  $("zoom-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("zoom-out").textContent)
      $("zoom-status").textContent = "Copied."
    } catch {
      getSelection()?.selectAllChildren($("zoom-out"))
      $("zoom-status").textContent = "Selected; copy it from the menu."
    }
  })
}

import path from "node:path"
import type { Page } from "@playwright/test"
import { startOf } from "../src/model/timeline"
import { round, type ViewManifest } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { expect, pressSpace, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { droppedShare, ENDS, lens, loupeKey, magnifier, recordRaf, waitHidden, waitShown } from "./probes/loupe"
import { panel } from "./probes/panel"
import { throttle } from "./probes/perf"
import {
  cdpTouches,
  doubleTap,
  drag,
  finger,
  FIT,
  frameAt,
  isNear,
  onFrame,
  pageAt,
  pageScale,
  panLimit,
  pinch,
  restingView,
  rubberband,
  stageBox,
  tap,
  touches,
  touchProjects,
  view,
  viewAbout,
  VIEWPORT,
  waitView,
  ZOOM,
  zoomedDistance,
  type ZoomProbeStep,
} from "./probes/zoom"

const PUBLIC = path.resolve(import.meta.dirname, "../public")
// The plan's bar for a picture against its source.
const DHASH_MAX = 4
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
// An even number of whole pixels near a share of the stage's width, so two fingers either side of a pixel land on pixels.
const even = (px: number) => 2 * Math.round(px / 2)

// ZM3: where a double tap at fit lands, by the tapped frame point.
const doubleTapAt = (f: { x: number; y: number }) => {
  const s = ZOOM.doubleTap
  return { scale: s, x: clamp(f.x - 0.5, -panLimit(s), panLimit(s)), y: clamp(f.y - 0.5, -panLimit(s), panLimit(s)) }
}

// ZM7: the UI regions a finger can land on in each arrangement, the gaps between them being the editor's and the app's.
const UI_REGIONS = {
  split: ['[data-part="editor"]', '[data-part="app"]', '[data-part="player-card"]', '[data-region="timeline"]', '[data-part="panel-card"]', '[data-part="toolbar"]'],
  sheet: ['[data-part="editor"]', '[data-part="app"]', '[data-region="top"]', '[data-region="timeline"]'],
}

const touchAction = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).touchAction)

// The round with the most boxes, so BBOX has something to draw.
function boxedRound(manifest: ViewManifest) {
  const counts = new Map<number, number>()
  for (const s of manifest.stats) if (s.S_Box && s.S_At.pos === 0) counts.set(s.S_At.round, (counts.get(s.S_At.round) ?? 0) + 1)
  return round([...counts].sort((a, b) => b[1] - a[1])[0]![0])
}

// In each box's own order: the box a tap picks paints last, so the paint order moves.
const drawnBoxes = (page: Page) =>
  page.locator('[data-part="boxes"] [data-part="box"]').evaluateAll((rects) =>
    (rects as SVGGraphicsElement[]).toSorted((a, b) => Number(a.dataset.i) - Number(b.dataset.i)).map((rect) => {
      const svg = rect.ownerSVGElement!.getBoundingClientRect()
      const b = rect.getBBox()
      return { x: svg.x + b.x, y: svg.y + b.y, width: b.width, height: b.height }
    }),
  )

test.describe("@zoom on every device", () => {
  test("the stage and the sheet take every touch, every UI region pans but never zooms, and the viewport meta never changes", async ({ page, open }) => {
    for (const html of ["/", "/demo/", "/demo/reel/", "/probe/"]) {
      const text = await (await page.request.get(html)).text()
      expect([...text.matchAll(/<meta\s+name="viewport"\s+content="([^"]*)"/g)].map((m) => m[1]), `${html}'s viewport meta`).toEqual([VIEWPORT])
    }
    await open()
    await engine(page).ready()
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", VIEWPORT)
    expect(await touchAction(page, "html")).toBe("pan-x pan-y")
    expect(await touchAction(page, '[data-region="stage"]')).toBe("none")
    const layout = (await page.locator('[data-part="editor"]').getAttribute("data-layout")) as keyof typeof UI_REGIONS
    for (const region of UI_REGIONS[layout]) expect(await touchAction(page, region), region).toBe("pan-x pan-y")

    if (layout === "sheet") {
      const p = panel(page)
      await expect(p.sheet).toHaveAttribute("data-snap", "peek")
      expect(await touchAction(page, '[data-part="panel-sheet"]'), "the peeking sheet").toBe("none")
      await p.raise.click()
      await expect(p.sheet).toHaveAttribute("data-snap", "up")
      expect(await touchAction(page, '[data-part="panel-sheet"]'), "the raised sheet").toBe("none")
    }
  })

  test("desktops find the stage at fit, whatever touches land on it", async ({ page, open }, info) => {
    test.skip(!!info.project.use.hasTouch, "ZM1: the touch projects zoom")
    await open()
    await engine(page).ready()
    const { b, c } = await stageBox(page)
    await touches(page, pinch(c, even(b.width * 0.1), even(b.width * 0.6)))
    await touches(page, doubleTap(c))
    await page.waitForTimeout(ZOOM.animMs + 200)
    expect(await view(page)).toMatchObject({ ...FIT, source: "stage" })
    await expect(page.getByRole("button", { name: /zoom/i })).toHaveCount(0)
  })
})

test.describe("@zoom", () => {
  test.beforeEach(touchProjects)

  test("a pinch keeps the point under the fingers there and pans with their midpoint, 1:1, and stays put on release", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const { b } = await stageBox(page)
    const p = onFrame(b, { x: 0.4, y: 0.45 })
    const f = frameAt(b, p, FIT)
    const d = even(b.width * 0.2)
    // Scale 2 about p: the pan that keeps f at p.
    await touches(page, pinch(p, d, 2 * d, { lift: false }))
    const panFor = (q: { x: number; y: number }, scale: number) => viewAbout(b, q, f, scale)
    await waitView(page, panFor(p, 2), 1e-3, "scale 2 with f under the fingers")

    // The midpoint moves; f follows it.
    const by = { x: 30, y: 20 }
    const q = { x: p.x + by.x, y: p.y + by.y }
    await touches(page, [...pinch(p, 2 * d, 2 * d, { down: false, by, lift: false, steps: 6 }), 80])
    await waitView(page, panFor(q, 2), 1e-3, "f under the moved midpoint")
    await touches(page, [finger.up(1, { x: q.x - d, y: q.y }), finger.up(2, { x: q.x + d, y: q.y })])
    await page.waitForTimeout(400)
    await waitView(page, panFor(q, 2), 1e-3, "a still release stays")
  })

  test("past zoom.max and below fit a pinch gives on the rubber band, and springs back on release", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const { b, c } = await stageBox(page)
    const d = even(b.width * 0.1)
    // ZM4 on the scale: x and d are the extra width and the stage's width, so in scale units d is 1.
    const f = frameAt(b, c, FIT)
    await touches(page, pinch(c, d, 8 * d, { lift: false }))
    await waitView(page, viewAbout(b, c, f, ZOOM.max + rubberband(8 - ZOOM.max, 1)), 1e-3, "past the cap")
    // The fingers lift one after the other, and the view springs back about where they pinched.
    await touches(page, [80, finger.up(1, { x: c.x - 4 * d, y: c.y }), 30, finger.up(2, { x: c.x + 4 * d, y: c.y })])
    await waitView(page, viewAbout(b, c, f, ZOOM.max), 1e-4, "springs back to zoom.max")

    await touches(page, doubleTap(c))
    await waitView(page, FIT, 1e-3)
    await touches(page, pinch(c, 4 * d, 2 * d, { lift: false }))
    await waitView(page, { scale: 1 - rubberband(0.5, 1), x: 0, y: 0 }, 2e-3, "below fit")
    await touches(page, [80, finger.up(1, { x: c.x - d, y: c.y }), finger.up(2, { x: c.x + d, y: c.y })])
    await waitView(page, FIT, 1e-3, "springs back to fit")
  })

  test("one finger does nothing at fit; zoomed it pans 1:1, gives past an edge and springs back, and a flick coasts", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const { b, c } = await stageBox(page)
    const corner = { x: c.x - 80, y: c.y - 60 }
    await touches(page, [...drag(c, corner, { lift: false }), 80, finger.up(1, corner)])
    await page.waitForTimeout(400)
    await waitView(page, FIT, 1e-9, "ZM6: no pan at fit")

    await touches(page, doubleTap(c))
    const s = ZOOM.doubleTap
    const zoomed = doubleTapAt(frameAt(b, c, FIT))
    await waitView(page, zoomed, 1e-6)
    // A slow drag: the frame point under the finger stays under it.
    const to = { x: c.x - 40, y: c.y - 30 }
    await touches(page, [...drag(c, to, { lift: false }), 80])
    const panned = { scale: s, x: zoomed.x + 40 / (s * b.width), y: zoomed.y + 30 / (s * b.height) }
    await waitView(page, panned, 1e-3, "1:1 with the finger")
    await touches(page, [finger.up(1, to)])
    await page.waitForTimeout(400)
    await waitView(page, panned, 1e-3, "no coast after a still release")

    // Past the right edge: ZM4 with x the px past the edge and d the stage's width.
    const pull = Math.round(b.width * 0.9)
    const far = { x: c.x - pull, y: c.y }
    await touches(page, [...drag(c, far, { lift: false }), 80])
    const limit = panLimit(s)
    const past = (panned.x + pull / (s * b.width) - limit) * s * b.width
    await waitView(page, { scale: s, x: limit + rubberband(past, b.width) / (s * b.width), y: panned.y }, 2e-3, "gives past the edge")
    await touches(page, [finger.up(1, far)])
    await waitView(page, { scale: s, x: limit, y: panned.y }, 1e-3, "springs back to the edge")

    // ZM9: a flick at 0.25 px/ms to the right coasts v / -ln(zoom.decel) px further. 30 px is past the tap's slop.
    await touches(page, drag(c, { x: c.x + 30, y: c.y }, { steps: 15 }))
    const coast = 0.25 / -Math.log(DEFAULTS["zoom.decel"]) / (s * b.width)
    const atLift = limit - 30 / (s * b.width)
    await waitView(page, { scale: s, x: atLift - coast, y: panned.y }, 0.15 * coast, "coasts on and slows to a stop")
    await page.waitForTimeout(600)
    await waitView(page, { scale: s, x: atLift - coast, y: panned.y }, 0.15 * coast, "and stays")
  })

  test("a double tap zooms to zoom.doubleTap centred on the tap and back to fit, while paused and while playing; a single tap does nothing", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    const { b, c } = await stageBox(page)
    await touches(page, tap(c))
    await page.waitForTimeout(ZOOM.doubleTapMs + 200)
    await waitView(page, FIT, 1e-9, "one tap")

    const t = onFrame(b, { x: 0.1, y: 0.3 })
    const centred = doubleTapAt(frameAt(b, t, FIT))
    expect(centred.x, "a tap near the left edge zooms only as far as the edge").toBe(-panLimit(ZOOM.doubleTap))
    await touches(page, doubleTap(t))
    await waitView(page, centred, 1e-6, "zoomed on the tap")
    await touches(page, doubleTap(c))
    await waitView(page, FIT, 1e-6, "back to fit")

    // ZM5: the zoom holds through play and step.
    await pressSpace(page)
    const u = onFrame(b, { x: 0.4, y: 0.55 })
    const there = doubleTapAt(frameAt(b, u, FIT))
    await touches(page, doubleTap(u))
    await waitView(page, there, 1e-6, "zoomed while playing")
    await expect.poll(async () => (await e.position()).at, ENDS).toBeGreaterThan(800)
    await pressSpace(page)
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(300)
    await waitView(page, there, 1e-6, "kept through play and a step")
  })

  test("zoomed on a settled frame the stage shows the zoom tier's own pixels, and never loads it for a frame the stage tier covers", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const { b, c } = await stageBox(page)

    await e.send({ type: "TAP", to: round(5) })
    await expect.poll(async () => (await e.position()).at, ENDS).toBe(startOf(tl, round(5)))
    await touches(page, doubleTap(c))
    const zoomed = doubleTapAt(frameAt(b, c, FIT))
    await waitView(page, zoomed, 1e-6)
    await page.waitForTimeout(500)
    expect((await view(page)).source, "R05 is 896 px across, under the 1008 px stage tier").toBe("stage")

    const r = round(20)
    const frame = manifest.frames[r - 1]!
    await e.send({ type: "TAP", to: r })
    await expect.poll(async () => (await e.position()).at, ENDS).toBe(startOf(tl, r))
    await expect.poll(async () => (await view(page)).source, ENDS).toBe("zoom")
    const v = await view(page)
    expect(isNear(v, zoomed, 1e-9), "the zoom held through the tap").toBe(true)
    await page.waitForTimeout(300)
    const shot = await page.screenshot({ clip: { x: b.x, y: b.y, width: b.width, height: b.height } })
    const d = await zoomedDistance(shot, path.join(PUBLIC, "media", frame.F_Src.zoom), { w: frame.F_NatW, h: frame.F_NatH }, v)
    expect(d, "dHash of the stage against the zoom tier").toBeLessThanOrEqual(DHASH_MAX)
    const zoomFetches = await page.evaluate(() => performance.getEntriesByType("resource").filter((e) => e.name.includes(".zoom.")).map((e) => e.name))
    expect(zoomFetches.map((u) => u.replace(/^.*\/frames\//, ""))).toEqual([frame.F_Src.zoom.replace(/^.*\/frames\//, "")])
  })

  test("under the fingers the stage keeps its own tier, shows the zoom tier once they lift, and keeps it through the next pinch", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const { c } = await stageBox(page)
    const r = round(20)
    const file = manifest.frames[r - 1]!.F_Src.zoom.replace(/^.*\//, "")
    await e.send({ type: "TAP", to: r })
    await expect.poll(async () => (await e.position()).at, ENDS).toBe(startOf(tl, r))
    await expect.poll(async () => (await e.last())?.source, ENDS).toBe("still")

    await touches(page, pinch(c, 60, 150, { lift: false }))
    const arrived = () => page.evaluate((file) => performance.getEntriesByType("resource").some((x) => x.name.endsWith(file)), file)
    await expect.poll(arrived, { ...ENDS, message: "the zoom tier loads while the fingers hold the pinch" }).toBe(true)
    await page.waitForTimeout(500)
    expect((await view(page)).source, "held by fingers").toBe("stage")
    await touches(page, pinch(c, 150, 150, { steps: 0, down: false }))
    await expect.poll(async () => (await view(page)).source, ENDS).toBe("zoom")

    await touches(page, pinch(c, 150, 120, { lift: false }))
    expect((await view(page)).source, "kept under the next pinch").toBe("zoom")
    await touches(page, pinch(c, 120, 120, { steps: 0, down: false }))
  })

  test("the boxes stay on their spots while the media zooms and pans", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const r = boxedRound(manifest)
    await e.send({ type: "TAP", to: r })
    await expect.poll(async () => (await e.position()).at, ENDS).toBe(startOf(tl, r))
    await page.getByRole("button", { name: "Bbox" }).click()
    await expect.poll(async () => (await drawnBoxes(page)).length, ENDS).toBeGreaterThan(0)
    const { b } = await stageBox(page)
    const atFit = await drawnBoxes(page)

    const t = onFrame(b, { x: 0.6, y: 0.4 })
    const v = doubleTapAt(frameAt(b, t, FIT))
    await touches(page, doubleTap(t))
    await waitView(page, v, 1e-6)
    await expect
      .poll(async () => {
        const drawn = await drawnBoxes(page)
        return (
          drawn.length === atFit.length &&
          drawn.every((box, i) => {
            const a = pageAt(b, frameAt(b, atFit[i]!, FIT), v)
            return Math.abs(box.x - a.x) <= 1.5 && Math.abs(box.y - a.y) <= 1.5 && Math.abs(box.width - atFit[i]!.width * v.scale) <= 1.5
          })
        )
      }, ENDS)
      .toBe(true)
  })

  test("LOUPE shows a fixed loupe at the image's centre, which a tap or a pinch dismisses, and it does not drag", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const { b, c } = await stageBox(page)
    const key = loupeKey(page)
    await expect(key).toBeVisible()
    await key.click()
    await expect(key).toHaveAttribute("aria-pressed", "true")
    await waitShown(page, { x: 0.5, y: 0.5 })
    await expect(magnifier(page)).toHaveAccessibleName("Magnifier at 50% across, 50% down, 2.5 times")

    // A drag that starts on the loupe moves neither it nor the media.
    const off = { x: c.x + 60, y: c.y + 40 }
    await touches(page, [...drag(c, off, { lift: false }), 80, finger.up(1, off)])
    await page.waitForTimeout(300)
    expect(await lens(page)).toMatchObject({ x: 0.5, y: 0.5 })
    await waitView(page, FIT, 1e-9)

    await touches(page, tap(c))
    await waitHidden(page)
    await expect(key).toHaveAttribute("aria-pressed", "false")

    // Zoomed, it still shows at the centre of what is on screen.
    const t = onFrame(b, { x: 0.3, y: 0.6 })
    const v = doubleTapAt(frameAt(b, t, FIT))
    await touches(page, doubleTap(t))
    await waitView(page, v, 1e-6)
    await key.click()
    await waitShown(page, { x: 0.5 + v.x, y: 0.5 + v.y }, 1e-6)
    const m = (await magnifier(page).boundingBox())!
    expect(Math.abs(m.x + m.width / 2 - (b.x + b.width / 2)), "on the stage's centre").toBeLessThanOrEqual(1.5)
    expect(Math.abs(m.y + m.height / 2 - (b.y + b.height / 2))).toBeLessThanOrEqual(1.5)

    const d = even(b.width * 0.2)
    await touches(page, pinch(c, d, d + 20, { lift: false, steps: 2 }))
    await waitHidden(page)
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await touches(page, [finger.up(1, { x: c.x - d / 2 - 10, y: c.y }), finger.up(2, { x: c.x + d / 2 + 10, y: c.y })])
  })
})

// The same pinch as real touches in Chromium, where the browser's own pinch and double-tap zoom would show.
test.describe("@pinch", () => {
  test("a pinch through CDP zooms the stage, and a pinch or a double tap anywhere else leaves the page at scale 1", async ({ page, open }, info) => {
    test.skip(info.project.name !== "touch-throttled", "CDP touches run on touch-throttled")
    await open()
    await engine(page).ready()
    const cdp = await page.context().newCDPSession(page)
    const { b, c } = await stageBox(page)
    const d = even(b.width * 0.15)
    await cdpTouches(cdp, [...pinch(c, d, 2 * d, { steps: 10, lift: false }), 80, [{ kind: "up", id: 1, x: 0, y: 0 }, { kind: "up", id: 2, x: 0, y: 0 }]])
    await waitView(page, { scale: 2, x: 0, y: 0 }, 2e-3, "a CDP pinch zooms the stage 2x about its centre")
    const zoomed = await restingView(page)
    expect(await pageScale(page)).toBe(1)

    const vh = page.viewportSize()!.height
    for (const selector of ['[data-region="top"]', '[data-region="timeline"]', '[data-part="panel-sheet"]']) {
      const box = (await page.locator(selector).first().boundingBox())!
      // The peeking sheet shows only its top above the window's bottom edge.
      const r = { ...box, height: Math.min(box.height, vh - box.y) }
      const at = { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }
      await cdpTouches(cdp, pinch(at, 20, even(Math.min(r.width * 0.8, 200)), { steps: 10 }))
      await page.waitForTimeout(300)
      expect(await pageScale(page), `${selector}: no page zoom from a pinch`).toBe(1)
    }
    const top = (await page.locator('[data-region="top"]').boundingBox())!
    const blank = { x: Math.round(top.x + top.width / 2), y: Math.round(top.y + top.height / 2) }
    await cdpTouches(cdp, [...tap(blank), 80, ...tap(blank)])
    await page.waitForTimeout(400)
    expect(await pageScale(page), "no page zoom from a double tap on the top bar").toBe(1)
    expect(isNear(await view(page), zoomed, 1e-9), "nothing else moved the media").toBe(true)
  })

  test("the probe's zoom page boxes each region in turn, sees a pinch and a double tap on it, and finds the page at scale 1", async ({ page }, info) => {
    test.skip(info.project.name !== "touch-throttled", "CDP touches run on touch-throttled")
    test.setTimeout(120_000)
    await page.goto("/probe/#zoom")
    await page.getByRole("button", { name: "Start" }).click()
    const cdp = await page.context().newCDPSession(page)
    const seen: string[] = []
    for (;;) {
      const next = await page.waitForFunction(
        (seen) => {
          const z = window.__zoomProbe
          return z?.done ? "done" : z?.step && !seen.includes(z.step.region) ? z.step : null
        },
        seen,
        { timeout: 60_000 },
      )
      const step = (await next.jsonValue()) as ZoomProbeStep | "done"
      if (step === "done") break
      seen.push(step.region)
      await cdpTouches(cdp, pinch(step.spot, 8, 24, { steps: 8 }))
      await page.waitForTimeout(150)
      await cdpTouches(cdp, doubleTap(step.spot, 80))
    }
    const result = (await page.evaluate(() => window.__zoomProbe!.result))!
    await info.attach("zoom-probe.json", { body: JSON.stringify(result, null, 2), contentType: "application/json" })
    expect(result.error).toBeUndefined()
    expect(result.layout).toBe("sheet")
    expect(result.steps.map((s) => s.region), "the plan's regions in the sheet layout").toEqual(expect.arrayContaining(["top bar", "stage", "wheel row", "sheet"]))
    for (const s of result.steps) {
      expect(s.untried, `${s.region}: both gestures seen`).toEqual([])
      expect(s.maxScale, `${s.region}: the page held at scale 1`).toBe(1)
    }
    expect(result.pass).toBe(true)
  })
})

test.describe("@perf", () => {
  test("zoom: dropped frames over a 2 s pinch and pan, and the zoom tier on screen after the pinch at 10 Mbps", async ({ page, open }, info) => {
    test.skip(info.project.name !== "touch-throttled", "the zoom's perf runs on touch-throttled")
    test.setTimeout(120_000)
    await open()
    const e = engine(page)
    await e.ready()
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const r = round(20)
    await e.send({ type: "TAP", to: r })
    await expect.poll(async () => (await e.position()).at, ENDS).toBe(startOf(tl, r))
    await expect.poll(async () => (await e.last())?.source, ENDS).toBe("still")
    const cdp = await page.context().newCDPSession(page)
    await throttle(cdp)
    const { b, c } = await stageBox(page)
    const half = Math.round(b.width * 0.225)
    // The throttle takes hold over the next few frames; the measure starts once it has.
    await page.waitForTimeout(500)

    const stop = await recordRaf(page)
    const started = Date.now()
    const startedAt = await page.evaluate(() => performance.now())
    await cdpTouches(cdp, pinch(c, even(b.width * 0.15), 2 * half, { steps: 30, lift: false }))
    for (let i = 0; Date.now() - started < 2000; i++) {
      const a = (i / 30) * Math.PI
      const m = { x: Math.round(c.x + Math.cos(a) * 30), y: Math.round(c.y + Math.sin(a) * 30) }
      await cdpTouches(cdp, [[{ kind: "move", id: 1, x: m.x - half, y: m.y }, { kind: "move", id: 2, x: m.x + half, y: m.y }]])
    }
    const ts = await stop()
    const endedAt = await page.evaluate(() => performance.now())
    await cdpTouches(cdp, [80, [{ kind: "up", id: 1, x: 0, y: 0 }, { kind: "up", id: 2, x: 0, y: 0 }]])
    await expect.poll(async () => (await view(page)).zoomAt, { timeout: 20_000 }).not.toBeNull()
    const toZoomMs = Math.max(0, (await view(page)).zoomAt! - endedAt)
    const dropped = droppedShare(ts)

    // When the zoom file was asked for and arrived, from the pinch's start, to tell a late request from a slow one.
    const file = manifest.frames[r - 1]!.F_Src.zoom.replace(/^.*\//, "")
    const fetched = await page.evaluate((file) => performance.getEntriesByType("resource").find((e) => e.name.endsWith(file)) as PerformanceResourceTiming | undefined, file)
    const result = {
      project: info.project.name,
      toZoomMs: Math.round(toZoomMs),
      pinchMs: Math.round(endedAt - startedAt),
      zoomRequestedMs: fetched ? Math.round(fetched.startTime - startedAt) : null,
      zoomArrivedMs: fetched ? Math.round(fetched.responseEnd - startedAt) : null,
      zoomBytes: fetched?.encodedBodySize ?? null,
      dropped: Number(dropped.toFixed(4)),
      rafFrames: ts.length,
      // The frames over 40 ms, as start+length from the pinch's start, to find what took them.
      longFrames: ts.flatMap((t, i) => (i > 0 && t - ts[i - 1]! > 40 ? [`${Math.round(ts[i - 1]! - startedAt)}+${Math.round(t - ts[i - 1]!)}`] : [])),
    }
    await info.attach(`zoom-perf-${info.project.name}.json`, { body: JSON.stringify(result, null, 2), contentType: "application/json" })
    expect.soft(dropped, "dropped frames over a 2 s pinch and pan").toBeLessThanOrEqual(0.05)
    expect.soft(toZoomMs, "pinch end to the zoom tier on screen, ms").toBeLessThanOrEqual(400)
  })
})

import type { Page } from "@playwright/test"
import { expect, pressSpace, test, VIEW } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { advance, ENDS, expectEditorOnFrame01, intro, introProjects, motionEngines, press } from "./probes/intro"
import { crop, difference, expected, grayOf, inView, outro, scenesOf, targetsOf, type Gray, type Rect, type Scenes } from "./probes/outro"
import { PERF_PROJECTS, throttle } from "./probes/perf"

const T0 = new Date("2026-12-14T00:00:00Z")
const FRAME_MS = 16

async function pausedClock(page: Page) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
}

// A target shows the right kind of picture: not squeezed, cropped or far off in the run. Neighbouring frames differ by
// as little as 0.012 here, under how differently the layer and the editor resample a frame (up to 0.09), so which frame
// is where in the stack and the grid is gather.test.ts's to check.
const MATCH = 0.15
// OT6: frame 01's plane sits exactly over the stage's picture as the layer hands over.
const HANDOVER_PX = 0.5

async function resting(page: Page) {
  const ui = intro(page)
  await advance(page, async () => (await ui.root.getAttribute("data-step")) === "resting", { stepMs: FRAME_MS, maxMs: 20_000 })
}

// The page's clock is paused, so the frame is fixed, but a busy Firefox can show a screenshot the canvas's previous
// frame. Capture until two in a row agree.
async function presented(page: Page, rect: Rect, want: Gray) {
  let last = NaN
  for (let i = 0; i < 6; i++) {
    const diff = difference(crop(await grayOf(await page.screenshot({ scale: "css", animations: "allow" })), rect), want)
    if (Math.abs(diff - last) < 1e-3) return diff
    last = diff
  }
  return last
}

function near(a: Rect, b: Rect, px: number) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height)) <= px
}

test.describe("@outro", () => {
  test.beforeEach(motionEngines)

  test("the pile opens into a grid and closes into a clickable pile", async ({ page, settings }, info) => {
    test.setTimeout(120_000)
    await pausedClock(page)
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
    const layer = outro(page)
    await advance(page, async () => ((await layer.probe())?.moment ?? "") === "grid", { stepMs: FRAME_MS, maxMs: 20_000 })
    await expect(layer.tap, "no tap while the grid spreads").toHaveCount(0)
    await advance(page, async () => ((await layer.probe())?.moment ?? "") === "cluster", { stepMs: FRAME_MS })
    await expect(layer.tap, "no tap while the grid closes").toHaveCount(0)
    await resting(page)
    expect((await layer.probe())!.moment).toBe("rest")
    const thread = (await page.locator('[data-part="intro"] [data-part="thread"]').boundingBox())!
    const header = (await page.locator('[data-part="intro"] header').boundingBox())!
    const composer = (await page.locator('[data-part="intro"] [data-part="composer"]').boundingBox())!
    expect(thread.y, "the thread starts under the header").toBeGreaterThanOrEqual(header.y + header.height - 0.5)
    expect(thread.y + thread.height, "and ends over the composer").toBeLessThanOrEqual(composer.y + 0.5)
    const tap = (await layer.tap.boundingBox())!
    expect(tap.width, "a single pile, not a grid").toBeLessThan(thread.width * 0.8)
    expect(tap.x).toBeGreaterThanOrEqual(thread.x - 0.5)
    expect(tap.x + tap.width).toBeLessThanOrEqual(thread.x + thread.width + 0.5)
    expect(tap.y).toBeGreaterThanOrEqual(thread.y - 0.5)
    expect(tap.y + tap.height).toBeLessThanOrEqual(thread.y + thread.height + 0.5)
    const card = { x: Math.round(tap.x), y: Math.round(tap.y), width: Math.floor(tap.width), height: Math.floor(tap.height) }
    const capture = async () => grayOf(await page.screenshot({ clip: card, scale: "css", animations: "allow" }))
    const idle = await capture()
    await page.clock.runFor(400)
    expect(difference(idle, await capture())).toBeLessThan(0.001)
    if (!info.project.use.hasTouch) {
      await layer.tap.hover()
      await page.clock.runFor(330)
      expect(difference(idle, await capture())).toBeGreaterThan(0.01)
      await page.mouse.move(1, 1)
      await page.clock.runFor(330)
      expect(difference(idle, await capture())).toBeLessThan(0.001)
    }
  })

  // OT1 to OT3 and OT6, a capture every 16 ms of the page's clock from the tap to the analyzer.
  test("a tap on the pile pans down with a trail of cards and lands frame 01 exactly on the screen", async ({ page, settings }, info) => {
    test.setTimeout(180_000)
    const m = await manifestOf(page, VIEW)
    await pausedClock(page)
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
    const ui = intro(page)
    const layer = outro(page)
    await resting(page)
    expect(await layer.probe()).toMatchObject({ planes: m.frames.length, moment: "rest", disposed: false })
    await expect(page.getByRole("button", { name: "Show Analysis", exact: true })).toBeFocused()
    const before = await scenesOf(page)
    expect(before, "the analyzer waits under the intro, laid out and unseen").toMatchObject({ intro: 0, editor: 0, editorOpacity: "0", canvas: 1 })
    const stage = (await targetsOf(page)).find((t) => t.kind === "stage")!.rect
    const want = await expected(page, m.frames[0]!, stage)

    await press(layer.tap, info)
    await expect(ui.root).toHaveAttribute("data-step", "panning")
    const pan: Scenes[] = []
    const handover: { editor: number; canvas: number; diff: number }[] = []
    let leadOnlyFrames = 0
    for (let t = 0, after = 0; after < 3; t += FRAME_MS) {
      if (t > 20_000) throw new Error("the pan never handed over to the analyzer")
      await page.clock.runFor(FRAME_MS)
      const s = await scenesOf(page)
      if (s.canvas) {
        pan.push(s)
        if (s.editor <= 2) {
          expect((await layer.probe())!.visibleCards, "only frame 01 remains visibly drawn just before the DOM handoff").toBe(1)
          leadOnlyFrames++
        }
      }
      if (s.canvas === 0 || s.editor <= HANDOVER_PX) handover.push({ editor: s.editor, canvas: s.canvas, diff: await presented(page, stage, want) })
      if (s.canvas === 0) after++
    }

    expect(pan.length, "the pan runs over several frames").toBeGreaterThan(10)
    pan.forEach((s, i) => {
      expect(s.intro, `frame ${i}: the intro is still on the page`).not.toBeNull()
      expect(Math.abs(s.editor - s.intro! - s.height), `frame ${i}: the analyzer follows the Gemini scene with no gap`).toBeLessThanOrEqual(0.5)
      expect(s.editorOpacity, `frame ${i}`).toBe("1")
      expect(s.overflow, `frame ${i}: no scrollbar for the scene below`).toBe("hidden")
      if (i > 0) expect(s.intro!, `frame ${i}: the camera only moves down`).toBeLessThanOrEqual(pan[i - 1]!.intro! + 1e-6)
    })
    expect(pan.some((s) => s.intro! < -s.height * 0.25 && s.intro! > -s.height * 0.75), "the camera passes between the scenes").toBe(true)
    expect(leadOnlyFrames, "the lead has time to settle on its own before the swap").toBeGreaterThan(2)
    expect(handover.some((h) => h.canvas === 1) && handover.some((h) => h.canvas === 0), "captures either side of the handover").toBe(true)
    for (const h of handover) expect(h.diff, `frame 01 on the stage, canvas ${h.canvas ? "on" : "gone"}`).toBeLessThanOrEqual(MATCH)

    const probe = (await layer.probe())!
    expect(probe).toMatchObject({ disposed: true, moment: "landed", memory: { geometries: 0, textures: 0 } })
    expect(near(probe.lead!, stage, HANDOVER_PX), `frame 01's plane ${JSON.stringify(probe.lead)} over the stage ${JSON.stringify(stage)}`).toBe(true)
    await expect(ui.root).toHaveCount(0)
    expect(await scenesOf(page)).toMatchObject({ intro: null, editor: 0, editorOpacity: "1", canvas: 0, overflow: "visible" })
    await page.clock.resume()
    await expectEditorOnFrame01(page)
    await expect(page.locator('[data-part="pagewheel"]')).toBeVisible()
    await pressSpace(page)
    await expect.poll(async () => (await engine(page).position()).tag, { message: "the analyzer takes input" }).toBe("playing")
  })

  test("a tap on the label under the pile starts the pan too", async ({ page, settings }, info) => {
    test.setTimeout(120_000)
    await pausedClock(page)
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
    const layer = outro(page)
    await resting(page)
    const box = (await layer.tap.boundingBox())!
    const label = { x: box.width / 2, y: box.height - 10 }
    if (info.project.use.hasTouch) await layer.tap.tap({ position: label })
    else await layer.tap.click({ position: label })
    await expect(intro(page).root).toHaveAttribute("data-step", "panning")
    await advance(page, async () => (await layer.canvas.count()) === 0, { stepMs: FRAME_MS, maxMs: 20_000 })
    await expect(intro(page).root).toHaveCount(0)
  })

  test("Show Analysis and its clickable pile stay aligned after resize", async ({ page, settings }, info) => {
    test.setTimeout(120_000)
    await pausedClock(page)
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
    const ui = intro(page)
    const layer = outro(page)
    await resting(page)
    await expect(layer.tap).toHaveText("Show Analysis")
    await expect(ui.root).toHaveAttribute("data-chrome-faded", "")
    const fade = await ui.root.locator("[data-intro-chrome]").evaluateAll((els) => els.map((el) => ({
      part: el.getAttribute("data-part") ?? el.tagName,
      property: getComputedStyle(el).transitionProperty,
      duration: getComputedStyle(el).transitionDuration,
    })))
    expect(fade.map((el) => el.part)).toEqual(["skip", "gemini", "composer", "disclaimer"])
    expect(fade.every((el) => el.property.startsWith("opacity") && Number.parseFloat(el.duration) >= 1)).toBe(true)

    // What the layer draws in the thread, read from the capture: nothing past the button but its focus ring, and the
    // pile within it. Gemini's header and composer stay for the pan, outside the thread.
    const pileUnder = async () => {
      const [button, label, thread] = await Promise.all([
        layer.tap.boundingBox(),
        ui.root.locator('[data-part="outro-label"]').boundingBox(),
        ui.root.locator('[data-part="thread"]').boundingBox(),
      ])
      const shot = await grayOf(await page.screenshot({ scale: "css", animations: "allow" }))
      const bg = shot.px[0]!
      const inside = (r: Rect, x: number, y: number, pad = 0) => x >= r.x - pad && x < r.x + r.width + pad && y >= r.y - pad && y < r.y + r.height + pad
      let outside = 0
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
      for (let y = Math.max(0, Math.floor(thread!.y)); y < Math.min(shot.h, thread!.y + thread!.height); y++) {
        for (let x = Math.max(0, Math.floor(thread!.x)); x < Math.min(shot.w, thread!.x + thread!.width); x++) {
          if (Math.abs(shot.px[y * shot.w + x]! - bg) < 0.06) continue
          if (!inside(button!, x, y, 8)) outside++
          // Inset past the focus ring, whose rounded corners cut inside the button's box.
          else if (!inside(label!, x, y, 2) && inside(button!, x, y, -8)) {
            x0 = Math.min(x0, x)
            y0 = Math.min(y0, y)
            x1 = Math.max(x1, x)
            y1 = Math.max(y1, y)
          }
        }
      }
      return { button: button!, label: label!, outside, pile: { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 } }
    }
    const check = (s: Awaited<ReturnType<typeof pileUnder>>, at: string) => {
      expect(s.outside, `${at}: drawn past the button`).toBeLessThanOrEqual(20)
      expect(s.pile.width, `${at}: the pile fills the button`).toBeGreaterThan(0.5 * s.button.width)
      expect(Math.abs(s.label.x + s.label.width / 2 - (s.pile.x + s.pile.width / 2)), `${at}: the label centred under the pile`).toBeLessThanOrEqual(8)
      expect(s.label.y, `${at}: the label below the pile`).toBeGreaterThanOrEqual(s.pile.y + s.pile.height - 4)
    }
    const before = await pileUnder()
    check(before, "as it shows")

    // Larger: the pile keeps its size and recentres, so it stays wholly in view.
    const view = page.viewportSize()!
    await page.setViewportSize({ width: Math.round(view.width * 1.1), height: Math.round(view.height * 1.05) })
    await page.clock.runFor(10 * FRAME_MS)
    const after = await pileUnder()
    check(after, "resized")
    expect(Math.abs(after.button.x - before.button.x), "the button moved with the pile").toBeGreaterThan(4)

    await expect(ui.composer).toHaveCSS("visibility", "hidden")
    await expect(ui.skip).toBeHidden()
    await expect(ui.root.locator('[data-part="gemini"]')).toBeHidden()
    await expect(ui.root.locator('[data-part="disclaimer"]')).toBeHidden()
    const g = after.pile
    if (info.project.use.hasTouch) await page.touchscreen.tap(g.x + g.width / 2, g.y + g.height / 3)
    else await page.mouse.click(g.x + g.width / 2, g.y + g.height / 3)
    await expect(ui.root).toHaveAttribute("data-step", "panning")
  })

  test("reduced motion crossfades to the editor with no layer and no tap", async ({ page, settings }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
    await expect(intro(page).root).toHaveCount(0, ENDS)
    expect(await outro(page).probe()).toBeNull()
    await expectEditorOnFrame01(page)
  })
})

// WebKit draws the layer too seldom here to read it frame by frame; it still pans, lands and disposes.
test.describe("@outro landing", () => {
  test.beforeEach(introProjects)

  test("the outro lands in the editor on frame 01 with its canvas removed", async ({ page, settings }, info) => {
    test.setTimeout(180_000)
    const m = await manifestOf(page, VIEW)
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
    const ui = intro(page)
    const layer = outro(page)
    await expect(ui.root).toHaveAttribute("data-step", "resting", { timeout: 60_000 })
    await press(layer.tap, info)
    await expect(layer.canvas).toHaveCount(0, { timeout: 60_000 })
    expect((await layer.probe())!.disposed).toBe(true)
    await expect(ui.root).toHaveCount(0, ENDS)
    await expectEditorOnFrame01(page)
    await engine(page).ready()
    const view = page.viewportSize()!
    const targets = (await targetsOf(page)).filter((t) => inView(t.rect, view))
    expect(targets.filter((t) => t.kind === "tile"), "tiles").toEqual([])
    const shot = await grayOf(await page.screenshot({ scale: "css" }))
    for (const t of targets) {
      const want = await expected(page, m.frames[t.round - 1]!, t.rect)
      expect(difference(crop(shot, t.rect), want), `${t.kind} ${t.round}`).toBeLessThanOrEqual(MATCH)
    }
  })
})

type Recorded = { __frames: number[]; __moments: { moment: string; t: number }[] }

test.describe("@perf", () => {
  test.beforeEach(({ browserName }, info) => {
    info.skip(!PERF_PROJECTS.includes(info.project.name) || browserName !== "chromium", "throttles come from Chromium's CDP")
  })

  test("drops at most 2% of frames over the gather, the grid and the pan, and the analyzer is ready after", async ({ page, settings }, info) => {
    test.setTimeout(120_000)
    if (info.project.name === "touch-throttled") await throttle(await page.context().newCDPSession(page))
    await page.addInitScript(() => {
      const w = window as unknown as Window & Recorded
      w.__frames = []
      w.__moments = []
      const tick = (t: number) => {
        w.__frames.push(t)
        const moment = w.__hkOutro?.moment
        if (moment && moment !== w.__moments.at(-1)?.moment) w.__moments.push({ moment, t })
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
    const ui = intro(page)
    await expect(ui.root).toHaveAttribute("data-step", "resting", { timeout: 60_000 })
    await press(outro(page).tap, info)
    await expect(ui.root).toHaveCount(0, ENDS)
    const read = () =>
      page.evaluate(() => {
        const w = window as unknown as Recorded
        return { frames: [...w.__frames], moments: [...w.__moments] }
      })
    await expect.poll(async () => (await read()).moments.map((m) => m.moment)).toEqual(["gather", "grid", "cluster", "rest", "pan", "landed"])
    const { frames, moments } = await read()
    const at = (moment: string) => moments.find((m) => m.moment === moment)!.t
    const spans = [
      { name: "gather", from: at("gather"), to: at("grid") },
      { name: "grid", from: at("grid"), to: at("rest") },
      { name: "pan", from: at("pan"), to: at("landed") },
    ]
    const gapsIn = (from: number, to: number) => {
      const inside = frames.filter((t) => t >= from && t <= to)
      return inside.slice(1).map((t, i) => t - inside[i]!)
    }
    const all = spans.flatMap((s) => gapsIn(s.from, s.to))
    const frame = [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)]!
    let dropped = 0
    let total = 0
    for (const s of spans) {
      const d = gapsIn(s.from, s.to).reduce((n, g) => n + Math.max(0, Math.round(g / frame) - 1), 0)
      const n = Math.round((s.to - s.from) / frame)
      info.annotations.push({ type: `dropped frames, ${s.name}`, description: `${d} of ${n}` })
      dropped += d
      total += n
    }
    expect(dropped / total, `${dropped} of ${total} frames`).toBeLessThanOrEqual(0.02)
    await engine(page).ready()
    await expectEditorOnFrame01(page)
  })
})

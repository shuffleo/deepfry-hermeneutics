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
      await expect.poll(() => layer.tap.evaluate((button) => button.matches(":hover"))).toBe(false)
      await advance(page, async () => difference(idle, await capture()) < 0.001, { stepMs: 80, maxMs: 1600 })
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
    const cardLimit = page.viewportSize()!.width <= 640 ? 12 : 24
    expect(await layer.probe()).toMatchObject({ planes: Math.min(cardLimit, m.frames.length), moment: "rest", disposed: false })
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
    await press(page.getByRole("button", { name: "Show Analysis", exact: true }), info)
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
    await expect(ui.root).toHaveAttribute("data-step", "gathering")
    await expect(ui.root).toHaveAttribute("data-chrome-faded", "")
    await expect(ui.skip).toBeVisible()
    await resting(page)
    await expect(page.getByRole("button", { name: "Show Analysis", exact: true })).toBeVisible()
    const fade = await ui.root.locator("[data-intro-chrome]").evaluateAll((els) => els.map((el) => ({
      part: el.getAttribute("data-part") ?? el.tagName,
      property: getComputedStyle(el).transitionProperty,
      duration: getComputedStyle(el).transitionDuration,
    })))
    expect(fade.map((el) => el.part)).toEqual(["skip", "gemini", "composer", "disclaimer"])
    expect(fade.every((el) => el.property.startsWith("opacity") && Number.parseFloat(el.duration) <= 0.5)).toBe(true)

    const label = page.getByRole("button", { name: "Show Analysis", exact: true })
    const before = (await layer.tap.boundingBox())!
    const view = page.viewportSize()!
    const resized = { width: Math.round(view.width * 1.1), height: Math.round(view.height * 1.05) }
    await page.setViewportSize(resized)
    await page.clock.runFor(10 * FRAME_MS)
    await expect.poll(async () => {
      const hit = await layer.tap.boundingBox()
      return hit ? Math.abs(hit.x - before.x) : 0
    }, { message: "the hit area recentres after resize" }).toBeGreaterThan(4)

    const [hit, button] = await Promise.all([layer.tap.boundingBox(), label.boundingBox()])
    expect(inView(hit!, resized), "the pile is reachable within the viewport").toBe(true)
    expect(inView(button!, resized), "Show Analysis is reachable within the viewport").toBe(true)
    expect(Math.abs(hit!.x + hit!.width / 2 - (button!.x + button!.width / 2))).toBeLessThanOrEqual(1)
    expect(button!.y).toBeGreaterThanOrEqual(hit!.y + hit!.height - 1)

    // CSS transitions follow the browser's clock independently of the GSAP timeline.
    await page.clock.resume()
    await expect(ui.composer).toBeHidden()
    await expect(ui.skip).toBeHidden()
    await expect(ui.root.locator('[data-part="gemini"]')).toBeHidden()
    await expect(ui.root.locator('[data-part="disclaimer"]')).toBeHidden()
    await press(layer.tap, info)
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

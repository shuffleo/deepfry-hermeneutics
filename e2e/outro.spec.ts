import type { Page } from "@playwright/test"
import type { Settings } from "../src/settings/registry"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { advance, ENDS, expectEditorOnFrame01, intro, introProjects, motionEngines, press } from "./probes/intro"
import { crop, difference, expected, grayOf, inView, outro, spread, targetsOf, type Gray, type Rect, type Target } from "./probes/outro"

const T0 = new Date("2026-12-14T00:00:00Z")
const FRAME_MS = 16

async function pausedClock(page: Page) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
}

// A target shows a picture, not the strip's well or the screen's black, and the right kind of picture: not squeezed,
// cropped or far off in the run. Neighbouring frames differ by as little as 0.012 here, under how differently the layer
// and the editor resample a frame (up to 0.09), so which frame lands where is variants.test.ts's to check.
const EMPTY = 0.03
const MATCH = 0.15

async function awaitingTap(page: Page) {
  const ui = intro(page)
  await advance(page, async () => (await ui.root.getAttribute("data-step")) === "awaiting-tap", { stepMs: FRAME_MS, maxMs: 20_000 })
}

test.describe("@outro", () => {
  test.beforeEach(motionEngines)

  for (const [mode, values] of [
    ["strip", { "timeline.mode": "strip" }],
    ["reel", { "timeline.mode": "reel" }],
  ] as const satisfies readonly (readonly [string, Partial<Settings>])[]) {
    test(`stack-grid deals frame 01 onto the stage and 01 to 50 onto the ${mode}, with no empty frame at any landing`, async ({ page, settings }, info) => {
      test.setTimeout(240_000)
      const m = await manifestOf(page, VIEW)
      await pausedClock(page)
      await settings(values, { intro: true, tools: false, query: { intro: "outro" } })
      const ui = intro(page)
      const layer = outro(page)
      // React shows a suspended editor on a timer, which the paused clock holds.
      const timeline = () => page.evaluate(() => document.querySelector<HTMLElement>('[data-part="editor"]')?.dataset.timeline)
      await advance(page, async () => (await timeline()) === mode, { stepMs: FRAME_MS, maxMs: 20_000 })
      await awaitingTap(page)
      expect((await layer.probe())!.planes).toBe(m.frames.length + 1)

      const view = page.viewportSize()!
      const targets = (await targetsOf(page)).filter((t) => inView(t.rect, view))
      expect(targets.filter((t) => t.kind === "tile").length, "tiles on screen").toBeGreaterThan(0)
      const want = new Map<Target, Gray>()
      for (const t of targets) want.set(t, await expected(page, m.frames[t.round - 1]!, t.rect))

      await press(layer.tap, info)
      const faults: string[] = []
      let after = 0
      for (let f = 0; f < 600 && after < 4; f++) {
        await page.clock.runFor(FRAME_MS)
        const probe = (await layer.probe())!
        const shot = await grayOf(await page.screenshot({ scale: "css", animations: "allow" }))
        const landed = new Set(probe.landed)
        const gone = (await layer.canvas.count()) === 0
        if (gone) after++
        for (const t of targets) {
          const key = t.kind === "stage" ? "stage" : t.round
          if (!gone && !landed.has(key)) continue
          const region = crop(shot, t.rect)
          const name = `${t.kind} ${t.round} at frame ${f}${gone ? " after the handover" : ""}`
          if (spread(region) < EMPTY) faults.push(`${name}: empty`)
          else if (difference(region, want.get(t)!) > MATCH) faults.push(`${name}: not frame ${String(t.round).padStart(2, "0")}`)
        }
      }
      expect(faults).toEqual([])
      await expect(layer.canvas).toHaveCount(0)
      const probe = (await layer.probe())!
      expect(probe.disposed).toBe(true)
      expect(probe.memory).toEqual({ geometries: 0, textures: 0 })
      await page.clock.resume()
      await expect(ui.root).toHaveCount(0, ENDS)
      await expectEditorOnFrame01(page)
    })
  }

  test("with the page wheel in the filmstrip's place, every plane lands stacked behind frame 01 on the stage", async ({ page, settings }, info) => {
    test.setTimeout(120_000)
    const m = await manifestOf(page, VIEW)
    await pausedClock(page)
    await settings({ "timeline.kind": "pagewheel" }, { intro: true, tools: false, query: { intro: "outro" } })
    const layer = outro(page)
    await awaitingTap(page)
    const stage = (await targetsOf(page)).find((t) => t.kind === "stage")!
    const want = await expected(page, m.frames[0]!, stage.rect)
    await press(layer.tap, info)
    await advance(page, async () => (await layer.canvas.count()) === 0, { stepMs: FRAME_MS, maxMs: 20_000 })
    const shot = await grayOf(await page.screenshot({ scale: "css", animations: "allow" }))
    expect(difference(crop(shot, stage.rect), want)).toBeLessThanOrEqual(MATCH)
    expect((await layer.probe())!.disposed).toBe(true)
  })

  test("Start Analysis sits under the stack, the whole stack is its button, both follow a resize, and a tap on the stack deals", async ({ page, settings }, info) => {
    test.setTimeout(120_000)
    await pausedClock(page)
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
    const ui = intro(page)
    const layer = outro(page)
    await awaitingTap(page)
    await expect(layer.tap).toHaveText("Start Analysis")

    // What the layer draws, read from the capture: nothing past the button but its focus ring, and the stack within it.
    const stackUnder = async () => {
      const [button, label, skip] = await Promise.all([layer.tap.boundingBox(), ui.root.locator('[data-part="outro-label"]').boundingBox(), ui.skip.boundingBox()])
      const shot = await grayOf(await page.screenshot({ scale: "css", animations: "allow" }))
      const bg = shot.px[0]!
      const inside = (r: Rect, x: number, y: number, pad = 0) => x >= r.x - pad && x < r.x + r.width + pad && y >= r.y - pad && y < r.y + r.height + pad
      let outside = 0
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
      for (let y = 0; y < shot.h; y++) {
        for (let x = 0; x < shot.w; x++) {
          if (Math.abs(shot.px[y * shot.w + x]! - bg) < 0.06 || inside(skip!, x, y, 2)) continue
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
      return { button: button!, label: label!, outside, stack: { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 } }
    }
    const check = (s: Awaited<ReturnType<typeof stackUnder>>, at: string) => {
      expect(s.outside, `${at}: drawn past the button`).toBeLessThanOrEqual(20)
      expect(s.stack.width, `${at}: the stack fills the button`).toBeGreaterThan(0.5 * s.button.width)
      expect(Math.abs(s.label.x + s.label.width / 2 - (s.stack.x + s.stack.width / 2)), `${at}: the label centred under the stack`).toBeLessThanOrEqual(8)
      expect(s.label.y, `${at}: the label below the stack`).toBeGreaterThanOrEqual(s.stack.y + s.stack.height - 4)
    }
    const before = await stackUnder()
    check(before, "as it shows")

    const view = page.viewportSize()!
    await page.setViewportSize({ width: Math.round(view.width * 0.8), height: Math.round(view.height * 0.9) })
    await page.clock.runFor(10 * FRAME_MS)
    const after = await stackUnder()
    check(after, "resized")
    expect(Math.abs(after.button.x - before.button.x), "the button moved with the stack").toBeGreaterThan(4)

    const s = after.stack
    if (info.project.use.hasTouch) await page.touchscreen.tap(s.x + s.width / 2, s.y + s.height / 3)
    else await page.mouse.click(s.x + s.width / 2, s.y + s.height / 3)
    await expect(ui.root).toHaveAttribute("data-step", "dealing")
  })

  test("reduced motion crossfades to the editor with no layer and no tap", async ({ page, settings }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
    await expect(intro(page).root).toHaveCount(0, ENDS)
    expect(await outro(page).probe()).toBeNull()
    await expectEditorOnFrame01(page)
  })
})

// WebKit draws the layer too seldom here to read it frame by frame; it still lands, in order, and disposes.
test.describe("@outro landing", () => {
  test.beforeEach(introProjects)

  test("the outro lands in the editor on frame 01 with the tiles in order and its canvas removed", async ({ page, settings }, info) => {
    test.setTimeout(180_000)
    const m = await manifestOf(page, VIEW)
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
    const ui = intro(page)
    const layer = outro(page)
    await expect(ui.root).toHaveAttribute("data-step", "awaiting-tap", { timeout: 60_000 })
    await press(layer.tap, info)
    await expect(layer.canvas).toHaveCount(0, { timeout: 60_000 })
    expect((await layer.probe())!.disposed).toBe(true)
    await expect(ui.root).toHaveCount(0, ENDS)
    await expectEditorOnFrame01(page)
    await engine(page).ready()
    const view = page.viewportSize()!
    const targets = (await targetsOf(page)).filter((t) => inView(t.rect, view))
    const tiles = targets.filter((t) => t.kind === "tile")
    expect(tiles.map((t) => t.round)).toEqual(tiles.map((_, i) => tiles[0]!.round + i))
    const shot = await grayOf(await page.screenshot({ scale: "css" }))
    for (const t of targets) {
      const want = await expected(page, m.frames[t.round - 1]!, t.rect)
      expect(difference(crop(shot, t.rect), want), `${t.kind} ${t.round}`).toBeLessThanOrEqual(MATCH)
    }
  })
})

import type { Page } from "@playwright/test"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { advance, ENDS, expectEditorOnFrame01, intro, introProjects, motionEngines, press } from "./probes/intro"
import { crop, difference, expected, grayOf, inView, outro, targetsOf } from "./probes/outro"

const T0 = new Date("2026-12-14T00:00:00Z")
const FRAME_MS = 16

async function pausedClock(page: Page) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
}

// A target shows the right kind of picture: not squeezed, cropped or far off in the run. Neighbouring frames differ by
// as little as 0.012 here, under how differently the layer and the editor resample a frame (up to 0.09), so which frame
// lands where is variants.test.ts's to check.
const MATCH = 0.15

async function awaitingTap(page: Page) {
  const ui = intro(page)
  await advance(page, async () => (await ui.root.getAttribute("data-step")) === "awaiting-tap", { stepMs: FRAME_MS, maxMs: 20_000 })
}

test.describe("@outro", () => {
  test.beforeEach(motionEngines)

  // TL1: the analyzer has no tiles to deal onto, so the stack-grid lands every plane behind frame 01.
  test("every plane lands stacked behind frame 01 on the stage", async ({ page, settings }, info) => {
    test.setTimeout(120_000)
    const m = await manifestOf(page, VIEW)
    await pausedClock(page)
    await settings({}, { intro: true, tools: false, query: { intro: "outro" } })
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

  test("the outro lands in the editor on frame 01 with its canvas removed", async ({ page, settings }, info) => {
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
    expect(targets.filter((t) => t.kind === "tile"), "tiles").toEqual([])
    const shot = await grayOf(await page.screenshot({ scale: "css" }))
    for (const t of targets) {
      const want = await expected(page, m.frames[t.round - 1]!, t.rect)
      expect(difference(crop(shot, t.rect), want), `${t.kind} ${t.round}`).toBeLessThanOrEqual(MATCH)
    }
  })
})

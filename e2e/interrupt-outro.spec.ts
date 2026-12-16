import type { Page, TestInfo } from "@playwright/test"
import { DEFAULTS } from "../src/settings/file"
import { expect, test } from "./fixtures"
import { advance, expectEditorOnFrame01, intro, press } from "./probes/intro"
import { outro, scenesOf } from "./probes/outro"

const T0 = new Date("2026-12-14T00:00:00Z")
const FRAME_MS = 16
// OT5's short pan, and one frame for the handover.
const SHORT_PAN_MS = DEFAULTS["outro.skipPanMs"] + 2 * FRAME_MS

async function pausedClock(page: Page) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
}

async function interrupt(page: Page, info: TestInfo, how: "Skip intro" | "Esc") {
  if (how === "Esc") await page.keyboard.press("Escape")
  else await press(intro(page).skip, info)
}

const MOMENTS = ["the gather", "the grid spreading", "the grid closing", "the pile at rest", "the pan"] as const

// Skip intro remains usable while visible. Escape can also shorten a pan already under way.
// WebKit draws the layer too seldom here to step through it.
test.describe("@interrupt @outro", () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === "webkit", "WebKit draws the outro's layer about once a second here")
  })

  for (const how of ["Skip intro", "Esc"] as const) {
    for (const moment of MOMENTS) {
      // Show Analysis fades Skip away; Escape remains available through the pan.
      if (how === "Skip intro" && moment === "the pan") continue
      test(`${how} during ${moment} runs the short pan to frame 01 with every plane disposed`, async ({ page, settings }, info) => {
        test.setTimeout(120_000)
        await pausedClock(page)
        await settings({ "intro.chromeFadeMs": 5000 }, { intro: true, query: { intro: "outro" } })
        const ui = intro(page)
        const layer = outro(page)
        await advance(page, async () => ((await layer.probe())?.moment ?? "") === "gather", { stepMs: FRAME_MS, maxMs: 20_000 })
        if (moment === "the gather") await page.clock.runFor(DEFAULTS["outro.gatherMs"] / 3)
        else if (moment === "the grid spreading") {
          await advance(page, async () => ((await layer.probe())?.moment ?? "") === "grid", { stepMs: FRAME_MS, maxMs: 20_000 })
          await page.clock.runFor(DEFAULTS["outro.gridMs"] / 3)
          expect((await layer.probe())!.moment).toBe("grid")
        } else if (moment === "the grid closing") {
          await advance(page, async () => ((await layer.probe())?.moment ?? "") === "cluster", { stepMs: FRAME_MS })
          await page.clock.runFor(DEFAULTS["outro.clusterMs"] / 3)
          expect((await layer.probe())!.moment).toBe("cluster")
        } else {
          await advance(page, async () => (await ui.root.getAttribute("data-step")) === "resting", { stepMs: FRAME_MS, maxMs: 20_000 })
          if (moment === "the pan") {
            await press(layer.tap, info)
            await page.clock.runFor(DEFAULTS["outro.panMs"] / 3)
            expect((await layer.probe())!.moment).toBe("pan")
          }
        }
        expect((await layer.probe())!.disposed).toBe(false)
        if (how === "Skip intro") await expect(ui.skip).toBeVisible()
        await interrupt(page, info, how)
        await page.clock.runFor(DEFAULTS["outro.skipPanMs"] / 2)
        const mid = await scenesOf(page)
        expect(mid.intro!, "half way, the intro is part way up").toBeLessThan(0)
        expect(mid.intro!).toBeGreaterThan(-mid.height)
        expect(Math.abs(mid.editor - mid.intro! - mid.height), "the analyzer follows it up with no gap").toBeLessThanOrEqual(0.5)
        await page.clock.runFor(SHORT_PAN_MS - DEFAULTS["outro.skipPanMs"] / 2)
        await expect(ui.root, "gone within the short pan").toHaveCount(0)
        await expect(layer.canvas).toHaveCount(0)
        const probe = (await layer.probe())!
        expect(probe.disposed).toBe(true)
        expect(probe.memory).toEqual({ geometries: 0, textures: 0 })
        expect(await scenesOf(page)).toMatchObject({ intro: null, editor: 0, editorOpacity: "1", canvas: 0, overflow: "visible" })
        await page.clock.resume()
        await expectEditorOnFrame01(page)
        await expect(page.locator('[data-part="editor"]')).not.toHaveAttribute("data-outro")
      })
    }
  }
})

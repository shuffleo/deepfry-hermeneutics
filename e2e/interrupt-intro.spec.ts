import type { Page, TestInfo } from "@playwright/test"
import { expect, test } from "./fixtures"
import { advance, ENDS, expectEditorOnFrame01, intro, press } from "./probes/intro"
import { outro } from "./probes/outro"

const T0 = new Date("2026-12-14T00:00:00Z")
const FRAME_MS = 16

async function pausedClock(page: Page) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
}

async function interrupt(page: Page, info: TestInfo, how: "Skip intro" | "Esc") {
  if (how === "Esc") await page.keyboard.press("Escape")
  else await press(intro(page).skip, info)
}

// IN10 and the Interruption section: Skip intro and Esc stop the intro at any point, crossfade to the editor on
// frame 01 and leave nothing of the outro behind. WebKit draws the layer too seldom here to step through it.
test.describe("@interrupt", () => {
  test.beforeEach(({ browserName }, info) => {
    info.slow(browserName === "webkit", "WebKit draws the intro's blurred layers in software here, many times their length")
  })

  for (const how of ["Skip intro", "Esc"] as const) {
    test(`${how} during the fast rounds lands on frame 01 in the editor and sends no more rounds`, async ({ page, openIntro }, info) => {
      test.setTimeout(240_000)
      await pausedClock(page)
      await openIntro()
      const ui = intro(page)
      for (const r of [1, 2]) {
        await advance(page, async () => (await ui.root.getAttribute("data-round")) === String(r) && (await ui.root.getAttribute("data-step")) === "ready")
        await press(ui.send, info)
      }
      await advance(page, async () => Number(await ui.root.getAttribute("data-round")) >= 15, { maxMs: 60_000 })
      await interrupt(page, info, how)
      const at = await page.locator('[data-part="reply"]').count()
      await page.clock.runFor(3000)
      expect(await page.locator('[data-part="reply"]').count(), "no round sends after the skip").toBeLessThanOrEqual(at)
      await page.clock.resume()
      await expect(ui.root).toHaveCount(0, ENDS)
      await expectEditorOnFrame01(page)
      const probe = await outro(page).probe()
      expect(probe === null || probe.disposed, "no outro plane outlives the intro").toBe(true)
      await expect(outro(page).canvas).toHaveCount(0)
    })

    for (const moment of ["the thinking", "the loader", "the glide"] as const) {
      test(`${how} during ${moment} lands on frame 01 in the editor and sends no more rounds`, async ({ page, openIntro }, info) => {
        test.setTimeout(240_000)
        await pausedClock(page)
        await openIntro()
        const ui = intro(page)
        await advance(page, async () => (await ui.root.getAttribute("data-step")) === "ready")
        await press(ui.send, info)
        if (moment === "the thinking") {
          await advance(page, async () => (await ui.root.getAttribute("data-step")) === "developing", { stepMs: FRAME_MS })
          await expect(ui.reply(1)).toHaveAttribute("data-stage", "thinking")
        } else if (moment === "the loader") {
          await advance(page, async () => (await ui.reply(1).getAttribute("data-stage")) === "loading", { stepMs: FRAME_MS })
        } else {
          await advance(page, async () => (await ui.root.getAttribute("data-round")) === "2" && (await ui.root.getAttribute("data-step")) === "ready")
          await press(ui.send, info)
          const smear = () =>
            page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('[data-layer="smear"]')].map((el) => Number(getComputedStyle(el).opacity))))
          await advance(page, async () => (await smear()) > 0.3, { stepMs: FRAME_MS, maxMs: 60_000 })
        }
        await interrupt(page, info, how)
        const at = await page.locator('[data-part="reply"]').count()
        await page.clock.runFor(3000)
        expect(await page.locator('[data-part="reply"]').count(), "no round sends after the skip").toBeLessThanOrEqual(at)
        await page.clock.resume()
        await expect(ui.root).toHaveCount(0, ENDS)
        await expectEditorOnFrame01(page)
      })
    }

    for (const moment of ["the grid", "the deal"] as const) {
      test(`${how} during ${moment} of the outro lands on frame 01 with every plane disposed`, async ({ page, settings, browserName }, info) => {
        test.skip(browserName === "webkit", "WebKit draws the outro's layer about once a second here")
        test.setTimeout(120_000)
        await pausedClock(page)
        await settings({}, { intro: true, query: { intro: "outro" } })
        const ui = intro(page)
        const layer = outro(page)
        if (moment === "the grid") {
          await advance(page, async () => ((await layer.probe())?.moment ?? "") === "grid", { stepMs: FRAME_MS, maxMs: 20_000 })
        } else {
          await advance(page, async () => (await ui.root.getAttribute("data-step")) === "awaiting-tap", { stepMs: FRAME_MS, maxMs: 20_000 })
          await press(layer.tap, info)
          await page.clock.runFor(400)
          expect((await layer.probe())!.moment).toBe("deal")
        }
        await expect(ui.skip).toBeVisible()
        await interrupt(page, info, how)
        await page.clock.resume()
        await expect(ui.root).toHaveCount(0, ENDS)
        await expect(layer.canvas).toHaveCount(0)
        const probe = (await layer.probe())!
        expect(probe.disposed).toBe(true)
        expect(probe.memory).toEqual({ geometries: 0, textures: 0 })
        await expectEditorOnFrame01(page)
        await expect(page.locator('[data-part="editor"]')).toHaveCSS("opacity", "1")
      })
    }
  }
})

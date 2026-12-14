import path from "node:path"
import { anchorAt } from "../src/model/timeline"
import { round } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEWS } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { longPress } from "./probes/press"
import { stillDistance } from "./probes/still"
import { SETTLE_MS, settledOn, timelineOf } from "./probes/timeline"

const PUBLIC = path.resolve(import.meta.dirname, "../public")
// The plan's bar for a settled frame against its still.
const DHASH_MAX = 4
const HOLD_MS = 2000
const FROM = 20

test.describe("@shuttle", () => {
  test("a 2 s hold each way shuttles in that direction and lands on a frame's still", async ({ page, open, media, browserName }, info) => {
    const touch = !!info.project.use.hasTouch
    const settle = browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default
    test.setTimeout(browserName === "webkit" ? 300_000 : 90_000)
    const e = engine(page)
    await open()
    await e.ready()
    const { tl } = await timelineOf(page, media)
    const manifest = await manifestOf(page, VIEWS[media])
    const canvas = page.locator('[data-region="stage"] canvas')
    await e.send({ type: "TAP", to: round(FROM) })
    await settledOn(page, tl, FROM, settle)

    const keys = { 1: page.getByRole("button", { name: "Next frame" }), [-1]: page.getByRole("button", { name: "Previous frame" }) }
    for (const dir of [1, -1] as const) {
      const from = (await e.position()).at
      await e.reset()
      if (touch) {
        // iOS: no callout and no selection on a long press. Engines without the property report nothing for it.
        const style = await keys[dir].evaluate((el) => getComputedStyle(el).getPropertyValue("-webkit-touch-callout"))
        expect(["none", ""], "the key's touch callout").toContain(style)
        const opened = await keys[dir].evaluate((el) => el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })))
        expect(opened, "a long press's context menu").toBe(false)
        await longPress(page, keys[dir], HOLD_MS, true)
        expect(await page.evaluate(() => getSelection()?.toString() ?? ""), "text selected by the long press").toBe("")
      } else {
        const arrow = dir > 0 ? "ArrowRight" : "ArrowLeft"
        await page.keyboard.down(arrow)
        await page.waitForTimeout(HOLD_MS)
        await page.keyboard.up(arrow)
      }

      const started = (await e.transport()).find((t) => t.type === "scrub-start")
      expect(started?.rate, "the hold shuttles in its direction").toBe(dir * DEFAULTS["shuttle.minRate"])
      await expect.poll(async () => (await e.position()).tag, { message: "the shuttle lands", timeout: settle }).toBe("paused")
      const { at } = await e.position()
      const landed = anchorAt(tl, at)
      expect(landed.pos, "lands on a frame").toBe(0)
      expect(Math.sign(at - from), `moved ${dir > 0 ? "forward" : "back"} from ${from} to ${at}`).toBe(dir)
      await settledOn(page, tl, landed.round, settle)
      const { tier } = (await e.stage())!
      const still = path.join(PUBLIC, "media", manifest.frames[landed.round - 1]!.F_Src[tier])
      expect(await stillDistance(await canvas.screenshot(), still), `R${landed.round}: dHash distance from the ${tier} still`).toBeLessThanOrEqual(DHASH_MAX)
    }
  })
})

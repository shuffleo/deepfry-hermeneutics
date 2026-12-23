import path from "node:path"
import { anchorAt } from "../src/model/timeline"
import { round } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { PERF_PROJECTS, runProbe, type TransportResult } from "./probes/perf"
import { longPress } from "./probes/press"
import { stillDistance } from "./probes/still"
import { SETTLE_MS, settledOn, timelineOf } from "./probes/timeline"

const PREVIEW = path.resolve(import.meta.dirname, "../dist")
// The plan's bar for a settled frame against its still.
const DHASH_MAX = 4
const HOLD_MS = 2000
const FROM = 20

test.describe("@shuttle", () => {
  // TL4, TR3, TR4: a long press on either page wheel key shuttles until release and lands on a still, on every profile.
  test("a 2 s hold on each page wheel key shuttles in its direction and lands on a frame's still", async ({ page, settings, browserName }, info) => {
    const touch = !!info.project.use.hasTouch
    const settle = browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default
    test.setTimeout(browserName === "webkit" ? 300_000 : 90_000)
    const e = engine(page)
    await settings({ "vcr.enabled": false }, { tools: false })
    await e.ready()
    const { tl } = await timelineOf(page)
    const manifest = await manifestOf(page, VIEW)
    const canvas = page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]')
    await e.send({ type: "TAP", to: round(FROM) })
    await settledOn(page, tl, FROM, settle)

    const keys = { 1: page.getByRole("button", { name: "Next page" }), [-1]: page.getByRole("button", { name: "Previous page" }) }
    for (const dir of [1, -1] as const) {
      const from = (await e.position()).at
      await e.reset()
      // iOS: no callout and no selection on a long press. Engines without the property report nothing for it.
      const style = await keys[dir].evaluate((el) => getComputedStyle(el).getPropertyValue("-webkit-touch-callout"))
      expect(["none", ""], "the key's touch callout").toContain(style)
      const opened = await keys[dir].evaluate((el) => el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })))
      expect(opened, "a long press's context menu").toBe(false)
      await longPress(page, keys[dir], HOLD_MS, touch)
      expect(await page.evaluate(() => getSelection()?.toString() ?? ""), "text selected by the long press").toBe("")

      const log = await e.transport()
      const started = log.find((t) => t.type === "scrub-start")
      expect(started?.rate, "the hold shuttles in its direction").toBe(dir * DEFAULTS["shuttle.minRate"])
      expect(log.filter((t) => t.type === "seek"), "the kit's repeat never pages").toEqual([])
      await expect.poll(async () => (await e.position()).tag, { message: "the shuttle lands", timeout: settle }).toBe("paused")
      const { at } = await e.position()
      const landed = anchorAt(tl, at)
      expect(landed.pos, "lands on a frame").toBe(0)
      expect(Math.sign(at - from), `moved ${dir > 0 ? "forward" : "back"} from ${from} to ${at}`).toBe(dir)
      await settledOn(page, tl, landed.round, settle)
      const { tier } = (await e.stage())!
      const still = path.join(PREVIEW, "media", manifest.frames[landed.round - 1]!.F_Src[tier])
      expect(await stillDistance(await canvas.screenshot(), still), `R${landed.round}: dHash distance from the ${tier} still`).toBeLessThanOrEqual(DHASH_MAX)
    }
  })
})

test.describe("@perf", () => {
  test("step and shuttle, both directions", async ({ page }, info) => {
    test.skip(!PERF_PROJECTS.includes(info.project.name), "perf runs on the perf projects")
    test.setTimeout(330_000)
    const run = await runProbe<TransportResult>(page, "transport", { throttle: info.project.name === "touch-throttled" })
    await info.attach(`perf-transport-${info.project.name}.json`, { body: JSON.stringify(run, null, 2), contentType: "application/json" })
    const { step, shuttle } = run.play
    expect.soft(step.p95Ms, "step: input to the first frame of the crossfade, p95 over 50").toBeLessThanOrEqual(run.touch ? 80 : 50)
    expect.soft(step.lateStill, "step: targets not alone on screen by image.fadeMs + 50 ms").toBe(0)
    for (const [way, r] of Object.entries({ forward: shuttle.forward, back: shuttle.back })) {
      expect.soft(r.maxRate, `shuttle ${way}: the ramp passes 4×`).toBeGreaterThanOrEqual(4)
      expect.soft(r.fps, `shuttle ${way}: presented frames per second`).toBeGreaterThanOrEqual(24)
      expect.soft(r.maxAgeMs, `shuttle ${way}: oldest frame presented`).toBeLessThanOrEqual(100)
      expect.soft(r.blank, `shuttle ${way}: blank frames`).toBe(0)
    }
  })
})

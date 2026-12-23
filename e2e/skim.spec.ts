import { DEMO_DEFAULTS } from "../src/demo/settings"
import { anchorOfAxis } from "../src/model/anchor"
import { anchorAt, frameNumber, msOf, nearestFrame, startOf } from "../src/model/timeline"
import { demoPageFor, expect, test } from "./fixtures"
import { engine, type PresentedFrame } from "./probes/engine"
import { SETTLE_MS, settledOn, timeline, timelineOf } from "./probes/timeline"

test.describe("@demo @skim", () => {
  test.beforeEach(({ browserName }, info) => {
    test.skip(!!info.project.use.hasTouch, "skim needs a hovering fine pointer")
    test.slow(browserName === "webkit", "software WebKit draws about a frame a second")
  })

  test("hovering shows frames on the stage while the playhead stays put, and leaving returns to the playhead", async ({ page, demo, browserName }, info) => {
    const wait = { timeout: browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default }
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info))
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
    const lcd = page.locator('[data-part="lcd"]')
    const skimmer = page.locator('[data-part="skimmer"]')
    const valueText = await t.slider.getAttribute("aria-valuetext")
    const box = await t.stripBox()

    for (const near of [4.5, 12, 25.25, 33, 48]) {
      const p = await t.stripPoint(near, rounds)
      await page.mouse.move(p.x, p.y, { steps: 4 })
      const at = msOf(tl, anchorOfAxis(p.axis))
      await expect.poll(async () => (await e.last())?.requested, { message: `the stage shows axis ${p.axis}`, ...wait }).toBeCloseTo(at, 0)
      await expect(t.slider, "the playhead's value text stays put").toHaveAttribute("aria-valuetext", valueText!)
      expect((await e.position()).at).toBe(0)
      await expect(skimmer).toBeVisible()
      const line = (await skimmer.boundingBox())!
      expect(Math.abs(line.x + line.width / 2 - p.x), "the skimmer line sits under the pointer").toBeLessThanOrEqual(1.5)
      await expect(lcd).toHaveAttribute("data-skim", "")
      await expect(lcd.locator('[data-kit="lcd-lit"]')).toHaveText(frameNumber(tl, at))
    }

    await page.mouse.move(box.x + box.width / 2, box.y - 120, { steps: 2 })
    await expect.poll(async () => (await e.last())?.requested, { message: "the stage returns to the playhead", ...wait }).toBe(0)
    await expect.poll(async () => (await e.last())?.source, wait).toBe("still")
    await expect(skimmer).toBeHidden()
    await expect(lcd).not.toHaveAttribute("data-skim")
    await expect(lcd.locator('[data-kit="lcd-lit"]')).toHaveText(frameNumber(tl, startOf(tl, 1)))
  })

  test("leaving fades the skim frame out over skim.leaveMs", async ({ page, demo, browserName }, info) => {
    test.skip(browserName === "webkit", "software WebKit draws about one frame a second, too few to see a 120 ms fade")
    const e = engine(page)
    const t = timeline(page)
    // The pause lands ten minutes after a fixed start, past any point the test reaches before its timeout, so a slow
    // runner never asks the clock to pause in the past.
    const start = Date.UTC(2026, 0, 1)
    await page.clock.install({ time: start })
    await demo(demoPageFor(info))
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
    const box = await t.stripBox()
    await page.mouse.move(Math.ceil(box.x + box.width) - 1, box.y + box.height / 2, { steps: 2 })
    await expect.poll(() => e.last()).toMatchObject({ source: "still", shown: startOf(tl, rounds) })
    await page.clock.pauseAt(start + 10 * 60_000)
    await e.reset()
    await page.mouse.move(box.x + box.width / 2, box.y - 120)
    await page.clock.runFor(DEMO_DEFAULTS["skim.leaveMs"] + 100)
    // MD1: the stage crossfades from the skim frame back to the playhead's, R01, its share rising through one half.
    const frames = await e.presented()
    const back = (f: PresentedFrame) => f.layers.find((l) => l.round === 1)?.weight ?? 0
    const fading = frames.filter((f) => f.source === "blend")
    expect(fading.length, "frames drawn during the fade").toBeGreaterThan(2)
    expect(back(fading[0]!)).toBeLessThan(0.5)
    expect(back(fading.at(-1)!)).toBeGreaterThan(0.5)
    for (let i = 1; i < fading.length; i++) expect(back(fading[i]!)).toBeGreaterThanOrEqual(back(fading[i - 1]!))
    const still = frames.find((f) => f.source === "still" && back(f) === 1)!
    expect(still.ts - fading[0]!.ts, "the fade lasts skim.leaveMs, to within a frame").toBeLessThanOrEqual(DEMO_DEFAULTS["skim.leaveMs"] + 17)
    expect(frames.filter((f) => f.source === "thumb"), "thumbs drawn on the way back").toEqual([])
  })

  test("a click commits the skim position and settles on the nearest frame without jumping back", async ({ page, demo, browserName }, info) => {
    const wait = { timeout: browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default }
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info))
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
    const p = await t.stripPoint(20.4, rounds)
    const { axis } = p
    await page.mouse.move(p.x, p.y, { steps: 4 })
    const skimAt = msOf(tl, anchorOfAxis(axis))
    await expect.poll(() => e.last(), wait).toMatchObject({
      source: "still",
      shown: startOf(tl, anchorAt(tl, skimAt).round),
    })
    await e.reset()
    await page.mouse.down()
    await page.mouse.up()
    const r = nearestFrame(tl, skimAt)
    await settledOn(page, tl, r, browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default)
    await expect(t.slider).toHaveAttribute("aria-valuetext", new RegExp(`^Frame ${r} of ${rounds},`))
    // Nothing between the click and the landing went back toward the old playhead at frame 1.
    const visible = (await e.presented()).flatMap(f => f.layers.filter(l => l.weight > 0).map(l => l.round))
    expect(visible.length, "the stage presents frames after the click").toBeGreaterThan(0)
    expect(Math.min(...visible), "the stage never jumps back").toBeGreaterThanOrEqual(anchorAt(tl, skimAt).round)
  })

  test("Space while skimming plays from the skimmer", async ({ page, demo, browserName }, info) => {
    const wait = { timeout: browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default }
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info))
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
    const p = await t.stripPoint(29, rounds)
    const skimAt = msOf(tl, anchorOfAxis(p.axis))
    await page.mouse.move(p.x, p.y, { steps: 4 })
    await expect.poll(async () => (await e.last())?.requested, wait).toBeCloseTo(skimAt, 0)
    await page.keyboard.press("Space")
    await expect
      .poll(async () => {
        const { tag, at } = await e.position()
        return { tag, fromSkimmer: at >= skimAt && at < startOf(tl, 31) }
      }, { timeout: SETTLE_MS.webkit })
      .toEqual({ tag: "playing", fromSkimmer: true })
  })
})

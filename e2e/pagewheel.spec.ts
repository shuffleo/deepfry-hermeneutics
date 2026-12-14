import type { Page } from "@playwright/test"
import { anchorAt, startOf } from "../src/model/timeline"
import { DEFAULTS } from "../src/settings/file"
import { expect, test } from "./fixtures"
import { engine } from "./probes/engine"
import { longPress } from "./probes/press"
import { SETTLE_MS, settledOn, timelineOf } from "./probes/timeline"

const PAGEWHEEL = { devmode: "true", timeline: "pagewheel" }

function measure(page: Page) {
  return page.evaluate(() => {
    const box = (selector: string) => {
      const r = document.querySelector(selector)!.getBoundingClientRect()
      return { y: r.y, width: r.width, height: r.height }
    }
    return {
      timeline: document.querySelector<HTMLElement>('[data-part="editor"]')!.dataset.timeline,
      deck: box('[data-region="deck"]'),
      region: box('[data-region="timeline"]'),
      stage: box('[data-region="stage"]'),
      transport: box('[data-part="transport"]'),
    }
  })
}

test.describe("@pagewheel", () => {
  test("?timeline=pagewheel with ?devmode=true puts the wheel in the filmstrip's place, and the deck takes the height it frees", async ({ page, open, media, browserName }, info) => {
    test.skip(media !== "image", "the wheel takes the same place in both modes")
    test.setTimeout(browserName === "webkit" ? 180_000 : 60_000)
    await open({ timeline: "pagewheel" })
    await expect(page.locator('[data-region="stage"]')).toBeVisible()
    const filmstrip = await measure(page)
    expect(filmstrip.timeline, "without the flag the URL changes nothing").not.toBe("pagewheel")

    // WebKit fails the thumbs still decoding as the page leaves, and the media store reports each one at once, so the
    // image view's thumb and still for every frame arrive first.
    const { rounds } = await timelineOf(page, media)
    const frames = () => page.evaluate(() => new Set(performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes("/frames/"))).size)
    await expect.poll(frames, { timeout: 60_000 }).toBeGreaterThanOrEqual(2 * rounds)
    await open(PAGEWHEEL)
    await expect(page.getByRole("navigation", { name: "Frames" })).toBeVisible()
    const wheel = await measure(page)
    expect(wheel.timeline).toBe("pagewheel")
    const min = DEFAULTS["look.minTarget"]
    for (const name of ["Previous page", "Next page"]) {
      const b = (await page.getByRole("button", { name }).boundingBox())!
      expect(Math.min(b.width, b.height), `${name} target`).toBeGreaterThanOrEqual(min)
    }

    const freed = filmstrip.region.height - wheel.region.height
    expect(freed, "the wheel's region is shorter than the filmstrip's").toBeGreaterThan(0)
    expect(wheel.deck.height - filmstrip.deck.height, "the deck gains what the timeline gave up").toBeCloseTo(freed, 0)
    // The Display grows wherever height held it; where width holds it, as on the iPad in portrait, it keeps its size.
    const heightBound = filmstrip.deck.height - filmstrip.stage.height - filmstrip.transport.height < 2
    if (heightBound) expect(wheel.stage.height, "the Display grows").toBeGreaterThan(filmstrip.stage.height)
    else expect(wheel.stage.height).toBeCloseTo(filmstrip.stage.height, 0)
    await info.attach(`${info.project.name} page wheel`, { body: await page.screenshot(), contentType: "image/png" })
  })

  test("chooses pages by pointer and keyboard, and its keys step a frame and keep paging while held", async ({ page, open, media, browserName }, info) => {
    test.skip(media !== "image", "the wheel drives the player the same way in both modes")
    const touch = !!info.project.use.hasTouch
    const webkit = browserName === "webkit"
    const settle = webkit ? SETTLE_MS.webkit : SETTLE_MS.default
    test.setTimeout(webkit ? 300_000 : 90_000)
    const e = engine(page)
    await open(PAGEWHEEL)
    await e.ready()
    const { tl } = await timelineOf(page, media)
    const wheel = page.getByRole("slider", { name: "Frames" })

    // The number one page right of the center is 46 px along the drum.
    const b = (await wheel.boundingBox())!
    const x = b.x + b.width / 2 + 46
    const y = b.y + b.height / 2
    if (touch) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
    await settledOn(page, tl, 2, settle)
    await expect(wheel).toHaveAttribute("aria-valuenow", "2")

    await wheel.focus()
    await page.keyboard.press("ArrowRight")
    await settledOn(page, tl, 3, settle)
    await page.keyboard.press("End")
    await settledOn(page, tl, 50, settle)
    await page.keyboard.press("Home")
    await settledOn(page, tl, 1, settle)
    await expect(wheel).toHaveAttribute("aria-valuenow", "1")

    const next = page.getByRole("button", { name: "Next page" })
    if (touch) await next.tap()
    else await next.click()
    await expect.poll(() => e.position(), { message: "a tap on the key steps one frame", timeout: settle }).toMatchObject({ tag: "paused", at: startOf(tl, 2) })

    // Held for hold.ms and ten repeats, it pages about eleven times; timers on CI's software WebKit run late.
    await longPress(page, next, DEFAULTS["hold.ms"] + 10 * DEFAULTS["pagewheel.repeatMs"], touch)
    const { at } = await e.position()
    const held = anchorAt(tl, at)
    expect(held.pos, "paging lands on frames").toBe(0)
    expect(held.round, "pages while held").toBeGreaterThanOrEqual(webkit ? 4 : 8)
    await expect(wheel).toHaveAttribute("aria-valuenow", String(held.round), { timeout: settle })
    await settledOn(page, tl, held.round, settle)
  })
})

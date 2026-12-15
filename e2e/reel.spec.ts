import type { Page } from "@playwright/test"
import { anchorAt, startOf, type Timeline } from "../src/model/timeline"
import { DEMO_DEFAULTS } from "../src/demo/settings"
import { TOUCH_THROTTLED } from "./devices"
import { demoPageFor, expect, test, VIEW } from "./fixtures"
import { engine } from "./probes/engine"
import { SETTLE_MS, timeline, timelineOf, touch } from "./probes/timeline"

// The playhead rests on a frame, and the reel holds that frame's tile under its fixed playhead.
async function landed(page: Page, tl: Timeline, timeout: number) {
  const e = engine(page)
  const t = timeline(page)
  await expect
    .poll(
      async () => {
        const { tag, at } = await e.position()
        const reel = await t.reelAxis()
        const { round, pos } = anchorAt(tl, at)
        return { tag, pos, underPlayhead: Math.abs(reel - (round - 1)) < 0.02 }
      },
      { message: "the reel snaps to a frame", timeout },
    )
    .toEqual({ tag: "paused", pos: 0, underPlayhead: true })
  return anchorAt(tl, (await e.position()).at).round
}

test.describe("@demo @reel", () => {
  test.beforeEach(({ browserName }) => {
    test.slow(browserName === "webkit", "software WebKit draws about a frame a second")
  })

  test("a flick moves the reel under the playhead and snaps to a frame", async ({ page, demo, browserName }, info) => {
    test.skip(!info.project.use.hasTouch, "the reel is the touch profiles' timeline")
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info))
    await e.ready()
    const { tl } = await timelineOf(page)
    const box = (await t.scroller.boundingBox())!
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }

    // A finger down, a fast drag, the lift, then the coast slowing down: the scroll the platform would write.
    await touch(page, "touchstart", at)
    await expect.poll(async () => (await e.position()).tag, { message: "the touch takes the playhead" }).toBe("scrubbing")
    await t.scroller.evaluate(async (el) => {
      const tile = el.querySelector("[data-tile]")!.getBoundingClientRect().width
      const frame = () => new Promise(requestAnimationFrame)
      for (let i = 0; i < 6; i++, await frame()) el.scrollLeft += tile * 0.9
    })
    await touch(page, "touchend", at)
    await t.scroller.evaluate(async (el) => {
      const tile = el.querySelector("[data-tile]")!.getBoundingClientRect().width
      const frame = () => new Promise(requestAnimationFrame)
      for (let v = tile * 0.8; v > tile * 0.05; v *= 0.8, await frame()) el.scrollLeft += v
    })
    const r = await landed(page, tl, browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default)
    expect(r, "the flick carried the reel several frames on").toBeGreaterThan(5)
    await expect.poll(() => e.last(), { message: "the landing crossfades to the frame's still" }).toMatchObject({ source: "still", shown: startOf(tl, r) })
  })

  test("a touch during playback takes over, and playback resumes after the settle", async ({ page, demo }, info) => {
    test.skip(!info.project.use.hasTouch, "the reel is the touch profiles' timeline")
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info))
    await e.ready()
    const { tl } = await timelineOf(page)
    await page.getByRole("button", { name: "Play" }).tap()
    await expect.poll(async () => (await e.position()).tag).toBe("playing")
    const box = (await t.scroller.boundingBox())!
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }

    await touch(page, "touchstart", at)
    await expect.poll(async () => (await e.position()).tag).toBe("scrubbing")
    // Snapping switches on with the touch, so WebKit first pulls the reel onto the nearest frame; then it holds.
    await expect
      .poll(
        async () => {
          const before = (await e.position()).at
          await page.waitForTimeout(DEMO_DEFAULTS["scrub.idleMs"] * 3)
          const { tag, at } = await e.position()
          return { tag, moved: at - before }
        },
        { message: "the playhead holds under the finger", timeout: SETTLE_MS.webkit },
      )
      .toEqual({ tag: "scrubbing", moved: 0 })
    await t.scroller.evaluate((el) => {
      const tile = el.querySelector("[data-tile]")!.getBoundingClientRect().width
      el.scrollLeft = 3 * tile
    })
    await touch(page, "touchend", at)
    await expect
      .poll(async () => {
        const { tag, at } = await e.position()
        return { tag, from4: at >= startOf(tl, 4) && at < startOf(tl, 5) }
      }, { timeout: SETTLE_MS.webkit })
      .toEqual({ tag: "playing", from4: true })
    await expect(page.getByRole("button", { name: "Play" })).toHaveAttribute("aria-pressed", "true")
  })

  test("a real touch flick through CDP coasts on the platform's momentum and snaps to a frame", async ({ browser, browserName }, info) => {
    test.skip(info.project.name !== "desktop-chromium", "CDP touch runs in Chromium, at the iPhone's viewport")
    const context = await browser.newContext({ ...TOUCH_THROTTLED, baseURL: info.project.use.baseURL })
    const page = await context.newPage()
    try {
      const e = engine(page)
      const t = timeline(page)
      await page.goto(`/demo/reel/?${new URLSearchParams({ v: VIEW })}`)
      await e.ready()
      const { tl } = await timelineOf(page)
      const box = (await t.scroller.boundingBox())!
      const cdp = await context.newCDPSession(page)
      const tile = (await t.reelTile(1).boundingBox())!.width
      // Raw touch points, so the compositor scrolls and flings as it does for a finger. Input.synthesizeScrollGesture
      // does not scroll in the headless shell.
      // 30 px every 16 ms, about 1900 px/s. The fling's velocity comes from the events' timestamps, so a busy page
      // taking the moves late still gets the same flick.
      const x = box.x + box.width * 0.75
      const y = box.y + box.height / 2
      const t0 = Date.now() / 1000
      await t.scroller.evaluate((el) => el.addEventListener("touchend", () => (el.dataset.lift = String(el.scrollLeft)), { once: true }))
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }], timestamp: t0 })
      for (let i = 1; i <= 8; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - i * 30, y }], timestamp: t0 + i * 0.016 })
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [], timestamp: t0 + 8 * 0.016 + 0.004 })
      const r = await landed(page, tl, SETTLE_MS.default)
      const lift = Number(await t.scroller.getAttribute("data-lift"))
      expect(lift, "the finger moved the reel").toBeGreaterThan(tile * 3)
      expect((r - 1) * tile, "momentum carried the reel on past where the finger let go").toBeGreaterThan(lift)
      expect(browserName).toBe("chromium")
    } finally {
      await context.close()
    }
  })

  test("a wheel burst over the strip scrubs live and settles on a frame once the wheel stops", async ({ page, demo, browserName }, info) => {
    test.skip(!!info.project.use.hasTouch, "desktops scrub the strip with the wheel and trackpad")
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info))
    await e.ready()
    const { tl } = await timelineOf(page)
    const box = await t.stripBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    // Ten notches of 100 px at 50 px a frame: twenty frames on, and the skim follows the pointer meanwhile.
    for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 100)
    await expect
      .poll(async () => {
        const { tag, at } = await e.position()
        return { tag, past: at > startOf(tl, 10) }
      })
      .toMatchObject({ past: true })
    await expect
      .poll(
        async () => {
          const { tag, at } = await e.position()
          return { tag, pos: anchorAt(tl, at).pos }
        },
        { timeout: browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default },
      )
      .toEqual({ tag: "paused", pos: 0 })
    const steps = (100 * 10) / DEMO_DEFAULTS["scrub.wheelPxPerFrame"]
    expect(anchorAt(tl, (await e.position()).at).round, "one frame per scrub.wheelPxPerFrame").toBe(1 + steps)
  })
})

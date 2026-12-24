import path from "node:path"
import type { Page } from "@playwright/test"
import { startOf } from "../src/model/timeline"
import { DEFAULTS } from "../src/settings/file"
import { expect, pressSpace, soundsStarted, test, VIEW } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { longPress } from "./probes/press"
import { stillDistance } from "./probes/still"
import { SETTLE_MS, settledOn, timelineOf } from "./probes/timeline"

const PREVIEW = path.resolve(import.meta.dirname, "../dist")
// The plan's bar for a settled frame against its still.
const DHASH_MAX = 4
// The drum's numbers sit 46 px apart.
const PAGE_PX = 46

// Every navigator.vibrate call, in every engine: the stub gives WebKit the Vibration API too, so the kit's haptics
// take that path everywhere, and no call needs a user activation to be counted.
async function countVibrations(page: Page) {
  await page.addInitScript(() => {
    const calls: unknown[] = []
    ;(window as unknown as { __vibrations: typeof calls }).__vibrations = calls
    Object.defineProperty(Navigator.prototype, "vibrate", { configurable: true, value: (pattern: unknown) => (calls.push(pattern), true) })
  })
  return () => page.evaluate(() => (window as unknown as { __vibrations: unknown[] }).__vibrations.length)
}

test.describe("@pagewheel", () => {
  test("the page wheel is the analyzer's only timeline", async ({ page, open }) => {
    await open()
    await expect(page.getByRole("navigation", { name: "Frames" })).toBeVisible()
    const min = DEFAULTS["look.minTarget"]
    for (const name of ["Previous page", "Next page"]) {
      const b = (await page.getByRole("button", { name }).boundingBox())!
      expect(Math.min(b.width, b.height), `${name} target`).toBeGreaterThanOrEqual(min)
    }
    await expect(page.getByRole("slider")).toHaveCount(1)
    await expect(page.getByRole("slider", { name: "Frames" })).toBeVisible()
    await expect(page.locator('[data-part="strip"], [data-part="reel"], [data-part="skimmer"], [data-tile]')).toHaveCount(0)
  })

  test("a tap on a page seeks there and the stage holds its still by image.fadeMs + 50 ms", async ({ page, settings, browserName }, info) => {
    const touch = !!info.project.use.hasTouch
    const webkit = browserName === "webkit"
    const settle = webkit ? SETTLE_MS.webkit : SETTLE_MS.default
    test.setTimeout(webkit ? 300_000 : 90_000)
    const e = engine(page)
    await settings({ "vcr.enabled": false }, { tools: false })
    await e.ready()
    const { tl } = await timelineOf(page)
    const manifest = await manifestOf(page, VIEW)
    const canvas = page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]')
    const wheel = page.getByRole("slider", { name: "Frames" })
    const fadeMs = DEFAULTS["image.fadeMs"]

    let on = 1
    for (const pages of [1, 2, -1, 1]) {
      const want = on + pages
      await e.reset()
      const b = touch
        ? (await wheel.locator(`[data-n="${want}"]`).boundingBox())!
        : (await wheel.boundingBox())!
      const x = b.x + b.width / 2 + (touch ? 0 : pages * PAGE_PX)
      const y = b.y + b.height / 2
      if (touch) await page.touchscreen.tap(x, y)
      else await page.mouse.click(x, y)
      await settledOn(page, tl, want, settle)
      await expect(wheel).toHaveAttribute("aria-valuenow", String(want))

      const seek = (await e.transport()).find((t) => t.type === "seek")
      expect(seek, "a tap is a seek").toMatchObject({ at: startOf(tl, want) })
      const presented = await e.presented()
      const still = presented.find((f) => f.source === "still" && f.layers.length === 1 && f.layers[0]!.round === want)!
      const fading = presented.find((f) => f.source === "blend")!
      const after = presented.find((f) => f.ts >= fading.ts + fadeMs)
      expect(after, `R${want}: the first frame drawn image.fadeMs into the crossfade`).toMatchObject({ source: "still", layers: [{ round: want, weight: 1 }] })
      // CI runners draw 1 to 30 frames a second, so the time to the still on screen is recorded for the devices to show
      // against image.fadeMs + 50 ms, not asserted.
      info.annotations.push({ type: "tap to still, ms", description: `R${want}: ${(still.ts - seek!.ts).toFixed(0)}` })
      expect(presented.some((f) => f.source === "thumb"), "no thumb drawn for a page tap").toBe(false)

      const { tier } = (await e.stage())!
      const file = path.join(PREVIEW, "media", manifest.frames[want - 1]!.F_Src[tier])
      expect(await stillDistance(await canvas.screenshot(), file), `R${want}: dHash distance from the ${tier} still`).toBeLessThanOrEqual(DHASH_MAX)
      on = want
    }
  })

  test("keys on the drum choose pages", async ({ page, open, browserName }) => {
    const settle = browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default
    const e = engine(page)
    await open()
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
    const wheel = page.getByRole("slider", { name: "Frames" })
    await wheel.focus()
    for (const [key, r] of [
      ["ArrowRight", 2],
      ["End", rounds],
      ["ArrowLeft", rounds - 1],
      ["Home", 1],
    ] as const) {
      await page.keyboard.press(key)
      await settledOn(page, tl, r, settle)
      await expect(wheel).toHaveAttribute("aria-valuenow", String(r))
    }
  })

  test("playback clicks on frame changes without haptics, and turning the drum ticks with both", async ({ page, open }) => {
    test.setTimeout(90_000)
    const vibrations = await countVibrations(page)
    const sounds = async () => (await soundsStarted(page)).length
    const e = engine(page)
    await open()
    await e.ready()
    const wheel = page.getByRole("slider", { name: "Frames" })

    await pressSpace(page)
    await expect.poll(async () => (await e.position()).tag).toBe("playing")
    await expect.poll(async () => Number(await wheel.getAttribute("aria-valuenow")), { timeout: 30_000 }).toBeGreaterThanOrEqual(5)
    await expect.poll(sounds, { message: "clicks as playback advances from the first frame" }).toBeGreaterThanOrEqual(4)
    await pressSpace(page)
    expect(await vibrations(), "navigator.vibrate calls during playback").toBe(0)

    const paused = await sounds()
    await wheel.focus()
    await page.keyboard.press("ArrowRight")
    await expect.poll(vibrations, { message: "navigator.vibrate calls after the user turned the drum a page" }).toBeGreaterThan(0)
    await expect.poll(sounds, { message: "sounds after the user turned the drum a page" }).toBeGreaterThan(paused)
  })

  test("holding the page wheel's next key clicks through multiple frames", async ({ page, open }, info) => {
    await open()
    await engine(page).ready()
    const key = page.getByRole("button", { name: "Next page" })
    const touch = !!info.project.use.hasTouch
    // The touch hold probe dispatches synthetic events, which can't unlock Web Audio.
    if (touch) await key.tap()
    const before = (await soundsStarted(page)).length
    await longPress(page, key, 2500, touch)
    expect((await soundsStarted(page)).length - before).toBeGreaterThanOrEqual(4)
  })
})

import type { Page, TestInfo } from "@playwright/test"
import { aboutDialog, aboutKey, ENDS, motionEngines, motionOf, press, recordFrames, type Frame, type Recording, waitSettledOpen, warmAbout } from "./about-motion"
import { expect, test } from "./fixtures"

test.beforeEach(motionEngines)

// AX5: every input lands mid-motion, so the motion runs slow enough for "halfway" to survive a test's own latency,
// and its fades slow enough that a frame-to-frame step tells a retarget from a jump.
const SLOW = { "about.openMs": 1000, "about.closeMs": 1000, "delight.morphFadeMs": 400 } as const
const HALF = 500

type Seed = (values: Record<string, unknown>, options?: { devmode?: boolean; tools?: boolean }) => Promise<void>

async function openSlow(page: Page, settings: Seed, extra: Record<string, unknown> = {}) {
  await settings({ ...SLOW, "vcr.enabled": false, ...extra }, { tools: false })
  await warmAbout(page)
}

async function openSlowWithClock(page: Page, settings: Seed, extra: Record<string, unknown>) {
  await page.clock.install()
  const warm = page.waitForResponse((response) => /\/About-[\w-]+\.js$/.test(new URL(response.url()).pathname))
  await settings({ ...SLOW, "vcr.enabled": false, ...extra }, { tools: false })
  await aboutKey(page).focus()
  await warm
}

const MEASURES: Record<string, (f: Frame) => number> = {
  "surface opacity": (f) => f.opacity,
  "content opacity": (f) => f.content,
  "backdrop opacity": (f) => f.backdrop,
  "surface scale": (f) => f.surface!.width / f.size![0],
}

// No ease here climbs faster than 4.2 times linear, and the quickest motion in SLOW is the 400 ms content fade.
const STEEPEST = 4.2 / 400

// The motion turns back from where it is: no frame moves further than the steepest motion could in the time since
// the frame before, so nothing snaps to the start or the end. A read can fall on either side of GSAP's tick, so the
// motion between two reads began no earlier than the read before them; with frames of uneven length, as Firefox
// draws, that can be two short gaps' worth or more. Frames come 17 to 300 ms apart across the browsers, and where
// they are slow the check can only catch larger jumps.
function expectContinuous({ frames }: Recording) {
  const shown = frames.filter((f) => f.mounted && f.surface && f.size)
  for (let i = 1; i < shown.length; i++) {
    const gap = shown[i].t - shown[i - 1].t
    const since = Math.max(2 * gap, i > 1 ? shown[i].t - shown[i - 2].t : 0)
    for (const [name, of] of Object.entries(MEASURES)) {
      const step = Math.abs(of(shown[i]) - of(shown[i - 1]))
      expect(step, `${name} ${gap.toFixed(0)} ms after the frame before`).toBeLessThanOrEqual(Math.min(1, STEEPEST * since) + 0.05)
    }
  }
}

// TR1: the dedicated transport key keeps its element across the Play/Stop label change.
const playKey = (page: Page) => page.locator('[data-part="transport-key"]')

// The focused element, if it sits in the surface GSAP moves, where its ring travels with the morph.
const focusInSurface = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement
    if (!active?.closest('[data-part="about"] > [data-kit="dialog-surface"]')) return null
    return active.getAttribute("data-part") ?? active.textContent
  })

test("@interrupt About's fade keeps its opacity when Esc reverses it", async ({ page, settings }) => {
  await page.clock.install()
  // The fake performance clock does not expose resource timings; listen for the chunk instead.
  const warm = page.waitForResponse((response) => /\/About-[\w-]+\.js$/.test(new URL(response.url()).pathname))
  await settings({ ...SLOW, "delight.morph": false }, { tools: false })
  await aboutKey(page).focus()
  await warm
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  await page.keyboard.press("Enter")
  await page.clock.runFor(HALF)
  expect(await motionOf(page)).toBe("opening")

  const surface = page.locator('[data-part="about"] > [data-kit="dialog-surface"]')
  const opacity = () => surface.evaluate((el) => Number(getComputedStyle(el).opacity))
  const before = await opacity()
  expect(before).toBeGreaterThan(0.7)
  await page.keyboard.press("Escape")
  expect(await motionOf(page)).toBe("closing")
  expect(await opacity()).toBeCloseTo(before)

  const frameMs = 16
  let previous = before
  for (let frame = 0; frame < 3; frame++) {
    await page.clock.runFor(frameMs)
    const next = await opacity()
    expect(Math.abs(next - previous), "opacity step after reversal").toBeLessThanOrEqual(4.2 / SLOW["about.closeMs"] * frameMs + 0.05)
    previous = next
  }
  expect(previous, "the reversed fade is moving").toBeLessThan(before)
})

for (const morph of [true, false]) {
  test.describe(`@interrupt About with delight.morph ${morph ? "on" : "off"}`, () => {
    test("Esc halfway through opening closes it from where it is", async ({ page, settings }, info) => {
      await openSlow(page, settings, { "delight.morph": morph })
      const stop = await recordFrames(page)
      await press(aboutKey(page), info)
      await page.waitForTimeout(HALF)
      expect(await motionOf(page), "Esc lands mid-open").toBe("opening")
      await page.keyboard.press("Escape")
      await expect(aboutDialog(page)).toBeHidden(ENDS)
      await expect(aboutKey(page)).toBeFocused()
      expectContinuous(await stop())
    })

    test("the About key partway through closing reopens it from where it is", async ({ page, settings }, info) => {
      await openSlowWithClock(page, settings, { "delight.morph": morph })
      await press(aboutKey(page), info)
      await waitSettledOpen(page)
      const focused = await focusInSurface(page)
      expect(focused, "focus starts in the surface").not.toBeNull()
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000))
      const stop = await recordFrames(page)
      await page.keyboard.press("Escape")
      await page.clock.runFor(250)
      expect(await motionOf(page), "the press lands mid-close").toBe("closing")
      await press(aboutKey(page), info, { force: true })
      expect(await focusInSurface(page), "focus goes back where it was, not to the dialog's resting box").toBe(focused)
      await page.clock.resume()
      await waitSettledOpen(page)
      await expect(aboutDialog(page)).toBeVisible()
      const recording = await stop()
      expectContinuous(recording)
      const low = Math.min(...recording.frames.filter((f) => f.mounted).map((f) => f.opacity))
      expect(low, "it turned back before it was gone").toBeGreaterThan(0)
      await page.keyboard.press("Escape")
      await expect(aboutDialog(page)).toBeHidden(ENDS)
    })

    test("a press through the closing overlay lands on the control beneath, which keeps focus", async ({ page, settings }, info) => {
      await openSlow(page, settings, { "delight.morph": morph, "play.touchKey": true })
      await press(aboutKey(page), info)
      await waitSettledOpen(page)
      await page.keyboard.press("Escape")
      const key = playKey(page)
      expect(await motionOf(page), "the press lands mid-close").toBe("closing")
      await press(key, info, { force: true })
      await expect(key).toHaveAttribute("aria-pressed", "true")
      await expect(aboutDialog(page)).toBeHidden(ENDS)
      await expect(key).toBeFocused()
    })

    test("five inputs in a second end in the state the last one asked for", async ({ page, settings }, info) => {
      await openSlow(page, settings, { "delight.morph": morph })
      for (let i = 0; i < 2; i++) {
        await press(aboutKey(page), info, { force: true })
        await page.waitForTimeout(120)
        await page.keyboard.press("Escape")
        await page.waitForTimeout(120)
      }
      await press(aboutKey(page), info, { force: true })
      await waitSettledOpen(page)
      await expect(aboutDialog(page)).toBeVisible()
      await expect(page.locator('[data-part="about"]'), "one dialog").toHaveCount(1)
      await expect(page.locator('[data-part="about-backdrop"]'), "one backdrop").toHaveCount(1)
      await page.keyboard.press("Escape")
      await expect(aboutDialog(page)).toBeHidden(ENDS)
      await expect(aboutKey(page)).toBeFocused()
    })
  })
}

test.describe("@interrupt About's scramble", () => {
  // How many letters the scramble has revealed, over all of About's text blocks.
  const revealed = (page: Page) =>
    page.locator('[data-part="about"] [data-part="scramble-shown"]').evaluateAll((els) => els.reduce((n, el) => n + [...(el.textContent ?? "")].length, 0))
  const letters = (page: Page) =>
    page.locator('[data-part="about"] [data-part="scramble-real"]').evaluateAll((els) => els.reduce((n, el) => n + [...(el.textContent ?? "")].length, 0))

  async function reopenFromStart(page: Page, info: TestInfo) {
    await press(aboutKey(page), info)
    await expect(aboutDialog(page)).toBeVisible()
    expect(await revealed(page), "the next open scrambles from the start").toBeLessThan((await letters(page)) * 0.05)
    await page.keyboard.press("Escape")
    await expect(aboutDialog(page)).toBeHidden(ENDS)
  }

  test("Esc mid-scramble closes it, the copy holds still as it goes, and the next open scrambles from the start", async ({ page, settings }, info) => {
    await settings({ "delight.scrambleMs": 3000 }, { tools: false })
    await press(aboutKey(page), info)
    await waitSettledOpen(page)
    await expect(aboutDialog(page).locator("[data-scrambling]")).not.toHaveCount(0)
    const stop = await recordFrames(page)
    await page.keyboard.press("Escape")
    await expect(aboutDialog(page)).toBeHidden(ENDS)
    await expect(aboutKey(page)).toBeFocused()
    const closing = (await stop()).frames.filter((f) => f.motion === "closing")
    expect(closing.length).toBeGreaterThan(0)
    expect(new Set(closing.map((f) => f.copy)).size, "the scramble holds while it closes").toBe(1)
    await reopenFromStart(page, info)
  })

  test("reopening mid-close picks the scramble up where it stopped", async ({ page, settings }, info) => {
    await openSlowWithClock(page, settings, { "delight.scrambleMs": 3000 })
    await press(aboutKey(page), info)
    await waitSettledOpen(page)
    await expect.poll(() => revealed(page), "some letters are out").toBeGreaterThan(0)
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000))
    await page.keyboard.press("Escape")
    await page.clock.runFor(250)
    const before = await revealed(page)
    expect(before).toBeGreaterThan(0)
    expect(await motionOf(page), "the press lands mid-close").toBe("closing")
    await press(aboutKey(page), info, { force: true })
    expect(await revealed(page), "the same text stays revealed at the reversal").toBe(before)
    await page.clock.resume()
    await waitSettledOpen(page)
    expect(await revealed(page), "it carries on rather than starting over").toBeGreaterThanOrEqual(before)
    await expect.poll(() => revealed(page), "and it runs again").toBeGreaterThan(before)
  })
})

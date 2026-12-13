import type { Page, TestInfo } from "@playwright/test"
import { aboutDialog, aboutKey, largestStep, press, recordFrames, waitSettledOpen, waitScrambled, type Frame } from "./about-motion"
import { expect, test } from "./fixtures"

// AX5: every input lands mid-motion, so the motion runs slow enough for "halfway" to survive a test's own latency.
const SLOW = { "about.openMs": 1000, "about.closeMs": 1000 } as const
const HALF = 500

type Seed = (values: Record<string, unknown>, options?: { devmode?: boolean; tools?: boolean }) => Promise<void>

async function openSlow(settings: Seed, extra: Record<string, unknown> = {}) {
  await settings({ ...SLOW, ...extra }, { tools: false })
}

// No frame jumps back to the start or straight to the end: the motion retargets from where it is.
function expectContinuous(frames: Frame[]) {
  const shown = frames.filter((f) => f.mounted)
  expect(largestStep(shown.map((f) => f.opacity)), "surface opacity").toBeLessThan(0.5)
  expect(largestStep(shown.map((f) => f.content)), "content opacity").toBeLessThan(0.5)
  expect(largestStep(shown.map((f) => f.backdrop)), "backdrop opacity").toBeLessThan(0.5)
  const drawn = shown.filter((f) => f.surface && f.size)
  expect(largestStep(drawn.map((f) => f.surface!.width / f.size![0])), "surface scale").toBeLessThan(0.5)
}

const mute = (page: Page) => page.locator('[data-region="transport"]').getByRole("button", { name: "Mute" })

for (const morph of [true, false]) {
  test.describe(`@interrupt About with delight.morph ${morph ? "on" : "off"}`, () => {
    test("Esc halfway through opening closes it from where it is", async ({ page, settings }, info) => {
      await openSlow(settings, { "delight.morph": morph })
      const stop = await recordFrames(page)
      await press(aboutKey(page), info)
      await page.waitForTimeout(HALF)
      await page.keyboard.press("Escape")
      await expect(aboutDialog(page)).toBeHidden()
      await expect(aboutKey(page)).toBeFocused()
      expectContinuous((await stop()).frames)
    })

    test("the About key halfway through closing reopens it from where it is", async ({ page, settings }, info) => {
      await openSlow(settings, { "delight.morph": morph })
      await press(aboutKey(page), info)
      await waitSettledOpen(page)
      const stop = await recordFrames(page)
      await page.keyboard.press("Escape")
      await page.waitForTimeout(HALF)
      await press(aboutKey(page), info, { timeout: 300 })
      await waitSettledOpen(page)
      await expect(aboutDialog(page)).toBeVisible()
      const { frames } = await stop()
      expectContinuous(frames)
      const low = Math.min(...frames.filter((f) => f.mounted).map((f) => f.opacity))
      expect(low, "it turned back before it was gone").toBeGreaterThan(0)
      await page.keyboard.press("Escape")
      await expect(aboutDialog(page)).toBeHidden()
    })

    test("a press through the closing overlay lands on the control beneath, which keeps focus", async ({ page, settings }, info) => {
      await openSlow(settings, { "delight.morph": morph })
      await press(aboutKey(page), info)
      await waitSettledOpen(page)
      await page.keyboard.press("Escape")
      const key = mute(page)
      await press(key, info, { timeout: 300 })
      await expect(key).toHaveAttribute("aria-pressed", "true")
      await expect(aboutDialog(page)).toBeHidden()
      await expect(key).toBeFocused()
    })

    test("five inputs in a second end in the state the last one asked for", async ({ page, settings }, info) => {
      await openSlow(settings, { "delight.morph": morph })
      for (let i = 0; i < 2; i++) {
        await press(aboutKey(page), info, { timeout: 300 })
        await page.waitForTimeout(120)
        await page.keyboard.press("Escape")
        await page.waitForTimeout(120)
      }
      await press(aboutKey(page), info, { timeout: 300 })
      await waitSettledOpen(page)
      await expect(aboutDialog(page)).toBeVisible()
      await expect(page.locator('[data-part="about"]'), "one dialog").toHaveCount(1)
      await expect(page.locator('[data-part="about-backdrop"]'), "one backdrop").toHaveCount(1)
      await page.keyboard.press("Escape")
      await expect(aboutDialog(page)).toBeHidden()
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

  async function reopenAndFinish(page: Page, info: TestInfo) {
    await press(aboutKey(page), info)
    await expect(aboutDialog(page)).toBeVisible()
    expect(await revealed(page), "the next open scrambles from the start").toBeLessThan((await letters(page)) * 0.05)
    await waitSettledOpen(page)
    await waitScrambled(page)
    for (const copy of await aboutDialog(page).locator('[data-part="scramble-copy"]').all()) await expect(copy).toBeHidden()
  }

  test("Esc mid-scramble closes it, the copy holds still as it goes, and the next open scrambles from the start", async ({ page, settings }, info) => {
    await settings({ "delight.scrambleMs": 3000 }, { tools: false })
    await press(aboutKey(page), info)
    await waitSettledOpen(page)
    await expect(aboutDialog(page).locator("[data-scrambling]")).not.toHaveCount(0)
    const stop = await recordFrames(page)
    await page.keyboard.press("Escape")
    await expect(aboutDialog(page)).toBeHidden()
    await expect(aboutKey(page)).toBeFocused()
    const closing = (await stop()).frames.filter((f) => f.motion === "closing")
    expect(closing.length).toBeGreaterThan(0)
    expect(new Set(closing.map((f) => f.copy)).size, "the scramble holds while it closes").toBe(1)
    await reopenAndFinish(page, info)
  })

  test("reopening mid-close picks the scramble up where it stopped", async ({ page, settings }, info) => {
    await settings({ ...SLOW, "delight.scrambleMs": 3000 }, { tools: false })
    await press(aboutKey(page), info)
    await waitSettledOpen(page)
    await page.keyboard.press("Escape")
    await page.waitForTimeout(HALF)
    const before = await revealed(page)
    expect(before).toBeGreaterThan(0)
    await press(aboutKey(page), info, { timeout: 300 })
    await waitSettledOpen(page)
    expect(await revealed(page), "it carries on rather than starting over").toBeGreaterThanOrEqual(before)
    await waitScrambled(page)
  })
})

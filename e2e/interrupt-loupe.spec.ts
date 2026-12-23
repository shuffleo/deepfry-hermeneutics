import type { Page } from "@playwright/test"
import { DEFAULTS } from "../src/settings/file"
import { expect, pressSpace, test } from "./fixtures"
import { engine } from "./probes/engine"
import { imageBox, loupeKey, magnifier, motionEngines, onImage, onePixel, waitHidden, waitShown } from "./probes/loupe"

const IN_MS = DEFAULTS["loupe.inMs"]
const OUT_MS = DEFAULTS["loupe.outMs"]
const FADE_MS = 600
// The longest scale-out the setting allows.
const SLOW_OUT_MS = 600
// The longest scale-in the setting allows.
const SLOW_IN_MS = 1000

// Keep the two inputs and their intervening animation time deterministic even
// when software WebGL stalls between Playwright commands.
async function freezeClock(page: Page) {
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 250))
}

async function reverseAfter(page: Page, ms: number, onLens = false) {
  await loupeKey(page).click({ force: true })
  await page.clock.runFor(ms)
  if (onLens) {
    const box = (await magnifier(page).boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  } else await loupeKey(page).click({ force: true })
  await page.clock.runFor(SLOW_IN_MS + SLOW_OUT_MS)
}

// The lens's scale or opacity on every frame from now until stop(). Each trace has its own id, so a stopped loop
// whose next frame is already queued cannot write into the next trace.
async function trace(page: Page, field: "scale" | "opacity" = "scale") {
  await page.evaluate((field) => {
    const w = window as unknown as { __trace?: (number | null)[]; __traceId?: number }
    const id = (w.__traceId ?? 0) + 1
    w.__traceId = id
    w.__trace = []
    const tick = () => {
      if (w.__traceId !== id) return
      w.__trace!.push(window.__hkEngine!.overlays().lens?.[field] ?? null)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, field)
  return () =>
    page.evaluate(() => {
      const w = window as unknown as { __trace?: (number | null)[]; __traceId?: number }
      w.__traceId = (w.__traceId ?? 0) + 1
      return w.__trace!
    })
}

// The end state: shown at full size or gone, nothing inert, the key's pressed state matching, and focus where the
// last input put it.
async function rests(page: Page, shown: boolean, focus: "key" | "loupe" | null) {
  if (shown) await waitShown(page)
  else await waitHidden(page)
  await expect(loupeKey(page)).toHaveAttribute("aria-pressed", String(shown))
  await expect(magnifier(page)).toHaveCount(shown ? 1 : 0)
  expect(await page.locator("[inert]").count(), "nothing left inert").toBe(0)
  if (focus === "key") await expect(loupeKey(page)).toBeFocused()
  if (focus === "loupe") await expect(magnifier(page)).toBeFocused()
}

test.describe("@interrupt", () => {
  test.beforeEach(motionEngines)

  test("the key reversed halfway through the scale-in scales it back out from where it was", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const key = loupeKey(page)
    const stop = await trace(page)
    await key.click()
    await page.waitForTimeout(IN_MS / 2)
    await key.click({ force: true })
    await rests(page, false, "key")
    const scales = (await stop()).filter((s): s is number => s !== null)
    const peak = scales.indexOf(Math.max(...scales))
    expect(scales[peak], "it never reached full size").toBeLessThan(1.2)
    const falling = scales.slice(peak)
    for (let i = 1; i < falling.length; i++) expect(falling[i], "it scales out from where it stood, without a jump back").toBeLessThanOrEqual(falling[i - 1]! + 1e-9)
  })

  // LP14: a click on the loupe dismisses it, from wherever its scale-in has got to. The scale-in eases back.out(s),
  // which peaks at 1 + 4s³ / 27(s + 1)² 61% of the way in at the default s; at its longest the click lands well before.
  test("a click on the loupe early in the scale-in scales it back out from where it was", async ({ page, settings }) => {
    await page.clock.install()
    await settings({ "loupe.inMs": SLOW_IN_MS, "vcr.enabled": false }, { tools: false })
    await engine(page).ready()
    const s = DEFAULTS["loupe.overshoot"]
    const overshoot = 1 + (4 * s ** 3) / (27 * (s + 1) ** 2)
    // The first show decodes the zoom tier, which can stall the main thread past the peak.
    await loupeKey(page).click()
    await waitShown(page)
    await loupeKey(page).click()
    await waitHidden(page)
    await freezeClock(page)
    const stop = await trace(page)
    await reverseAfter(page, SLOW_IN_MS / 4, true)
    await rests(page, false, null)
    const scales = (await stop()).filter((s): s is number => s !== null)
    const peak = scales.indexOf(Math.max(...scales))
    expect(scales[peak], "it turned before the ease's peak").toBeLessThan(overshoot - 0.01)
    const falling = scales.slice(peak)
    for (let i = 1; i < falling.length; i++) expect(falling[i], "it scales out from where it stood, without a jump back").toBeLessThanOrEqual(falling[i - 1]! + 1e-9)
  })

  test("the key reversed during the scale-out scales it back in to full size from where it was", async ({ page, settings }) => {
    // The scale-out eases out, so at the default length a late click can land after it ends; this one cannot.
    await page.clock.install()
    await settings({ "loupe.outMs": SLOW_OUT_MS, "vcr.enabled": false }, { tools: false })
    await engine(page).ready()
    const key = loupeKey(page)
    await key.click()
    await waitShown(page)
    await freezeClock(page)
    const stop = await trace(page)
    await reverseAfter(page, SLOW_OUT_MS / 4)
    await rests(page, true, "key")
    const seen = await stop()
    expect(seen, "it never went away").not.toContain(null)
    const scales = seen as number[]
    const low = scales.indexOf(Math.min(...scales))
    expect(scales[low], "it turned before it vanished").toBeGreaterThan(0)
    expect(scales[low], "it scaled out before it turned").toBeLessThan(1)
    const back = scales.slice(low, scales.indexOf(Math.max(...scales.slice(low)), low) + 1)
    for (let i = 1; i < back.length; i++) expect(back[i], "it scales back in from where it stood, without a jump").toBeGreaterThanOrEqual(back[i - 1]! - 1e-9)
  })

  test("under reduced motion it fades in at full size, and a press halfway fades it back out from where it was", async ({ page, settings }) => {
    await page.clock.install()
    await page.emulateMedia({ reducedMotion: "reduce" })
    // Long enough that a click lands halfway through the fade.
    await settings({ "a11y.reducedFadeMs": FADE_MS, "vcr.enabled": false }, { tools: false })
    await engine(page).ready()
    await freezeClock(page)
    const scales = await trace(page, "scale")
    await reverseAfter(page, FADE_MS / 2)
    await rests(page, false, "key")
    expect((await scales()).filter((s) => s !== null && s !== 1), "never scales").toEqual([])

    const opacities = await trace(page, "opacity")
    await reverseAfter(page, FADE_MS / 2)
    await rests(page, false, "key")
    const seen = (await opacities()).filter((o): o is number => o !== null)
    const peak = seen.indexOf(Math.max(...seen))
    expect(seen[peak], "it never reached full opacity").toBeLessThan(1)
    const falling = seen.slice(peak)
    for (let i = 1; i < falling.length; i++) expect(falling[i], "it fades out from where it stood").toBeLessThanOrEqual(falling[i - 1]! + 1e-9)
  })

  test("five presses of the loupe key in one second end where the last one says", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const key = loupeKey(page)
    for (let i = 0; i < 5; i++) {
      await key.click({ force: true })
      await page.waitForTimeout(150)
    }
    await rests(page, true, "key")
    await key.click({ force: true })
    await rests(page, false, "key")
  })

  test("Esc halfway through the scale-in hides it and gives focus back to the loupe key", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    await page.keyboard.press("l")
    await expect(magnifier(page)).toBeFocused()
    await page.waitForTimeout(IN_MS / 2)
    await page.keyboard.press("Escape")
    await rests(page, false, "key")
  })

  test("a click on the image while it scales out brings it back there", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    await page.keyboard.press("l")
    await waitShown(page)
    await page.keyboard.press("l")
    await page.waitForTimeout(OUT_MS / 2)
    const b = await imageBox(page)
    const p = onImage(b, { x: 0.25, y: 0.3 })
    await page.mouse.click(p.x, p.y)
    await waitShown(page, { x: 0.25, y: 0.3 }, onePixel(b))
    await rests(page, true, null)
  })

  test("Space during the scale-in leaves it scaling in to full size while playback starts", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    await loupeKey(page).click()
    await page.waitForTimeout(IN_MS / 4)
    await pressSpace(page)
    await rests(page, true, null)
    await expect.poll(async () => (await e.position()).tag).toBe("playing")
    await pressSpace(page)
  })

  test("the pointer in and out while the + label eases leaves it where the last move put it", async ({ page, settings }) => {
    await settings({ "delight.plusCursor": true }, { tools: false })
    await engine(page).ready()
    const label = page.locator('[data-part="plus-label"]')
    const b = await imageBox(page)
    const inside = onImage(b, { x: 0.4, y: 0.5 })
    const outside = { x: b.x + b.width / 2, y: b.y - 60 }
    await page.mouse.move(inside.x, inside.y, { steps: 3 })
    await page.mouse.move(outside.x, outside.y)
    await page.mouse.move(inside.x + 20, inside.y + 10)
    await page.waitForTimeout(DEFAULTS["delight.plusLagMs"] * 3)
    await expect(label).toBeVisible()
    expect(await label.evaluate((el) => getComputedStyle(el).opacity)).toBe("1")
    const box = (await label.boundingBox())!
    expect(Math.abs(box.x - (inside.x + 20 + DEFAULTS["delight.plusOffsetPx"])), "settled on the last pointer").toBeLessThanOrEqual(1)

    await page.mouse.move(inside.x - 30, inside.y)
    await page.mouse.move(outside.x, outside.y)
    await page.waitForTimeout(DEFAULTS["delight.plusLagMs"])
    await expect(label).toBeHidden()
  })
})

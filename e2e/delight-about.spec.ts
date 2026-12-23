import { aboutDialog, aboutKey, aboutProjects, centre, ENDS, type Frame, motionEngines, press, recordFrames, scaleOf, waitScrambled, waitSettledOpen } from "./about-motion"
import { expect, test } from "./fixtures"

// @about's open and close with DL7 (the morph) and DL8 (the scramble) each on and off.
for (const morph of [true, false]) {
  for (const scramble of [true, false]) {
    test.describe(`@delight About with delight.morph ${morph ? "on" : "off"} and delight.scramble ${scramble ? "on" : "off"}`, () => {
      test.beforeEach(motionEngines)

      test("opens and closes with its motion, and gives focus back to the key", async ({ page, settings }, info) => {
        if (morph) await page.clock.install()
        await settings({ "delight.morph": morph, "delight.scramble": scramble, "vcr.enabled": false }, { tools: false })
        const key = aboutKey(page)
        if (morph) {
          await key.waitFor()
          await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2_000))
        }
        const keyBox = (await key.boundingBox())!
        const stop = await recordFrames(page)
        await press(key, info, { force: morph })
        const dialog = aboutDialog(page)
        if (morph) {
          await dialog.locator('[data-kit="dialog-surface"]').waitFor({ state: "attached" })
          await page.clock.resume()
        }
        await expect(dialog).toBeVisible()
        await waitSettledOpen(page)
        if (scramble) await waitScrambled(page)
        const final = (await dialog.locator('[data-kit="dialog-surface"]').boundingBox())!
        await page.keyboard.press("Escape")
        await expect(dialog).toBeHidden(ENDS)
        await expect(key).toBeFocused()

        const { frames, writes } = await stop()
        const shown = frames.filter((f) => f.mounted && f.surface)
        expect(shown.some((f) => f.scrambling > 0), "the text scrambles in").toBe(scramble)
        const drawn = writes.filter((f) => f.surface)
        if (!morph) {
          // AB2: a fade and a slight scale, in place.
          const scales = drawn.map(scaleOf)
          expect(Math.max(...scales), "it scales slightly").toBeGreaterThan(1)
          expect(Math.max(...scales)).toBeLessThan(1.1)
          for (const f of drawn) expect(Math.abs(centre(f.surface!).x - centre(final).x), "it stays in place").toBeLessThan(1)
          return
        }
        // DL7: GSAP first sets the surface in the key's box, unseen, and grows it from there; a close plays it back
        // until it is in the key's box again and gone.
        const onKey = (f: Frame, when: string) => {
          for (const side of ["x", "y", "width", "height"] as const) expect(Math.abs(f.surface![side] - keyBox[side]), `${when} on the key: ${side}`).toBeLessThan(2)
          expect(f.opacity, `${when} unseen`).toBe(0)
        }
        onKey(drawn[0], "starts")
        onKey(drawn.at(-1)!, "ends")
        expect(shown.filter((f) => f.content > 0).every((f) => f.opacity === 1), "the content fades in over a whole surface").toBe(true)
      })
    })
  }
}

test.describe("@delight About's scramble", () => {
  test.beforeEach(aboutProjects)

  test("keeps the dialog's size from the first frame to the last, hides its copy and reads whole from the start", async ({ page, settings, browserName }, info) => {
    // On a runner, software WebKit waits out the whole scramble at about a frame a second while the stage decodes
    // its full-tier stills (a 2x screen at 1440 x 900, MD6).
    if (browserName === "webkit") test.setTimeout(180_000)
    await settings({}, { tools: false })
    const stop = await recordFrames(page)
    await press(aboutKey(page), info)
    const dialog = aboutDialog(page)
    await expect(dialog).toBeVisible()
    const early = await dialog.ariaSnapshot()
    await expect(dialog.locator("[data-scrambling]"), "read mid-scramble").not.toHaveCount(0)
    for (const copy of await dialog.locator('[data-part="scramble-copy"]').all()) await expect(copy).toHaveAttribute("aria-hidden", "true")

    await waitSettledOpen(page)
    await waitScrambled(page)
    for (const copy of await dialog.locator('[data-part="scramble-copy"]').all()) await expect(copy, "the copies go once it is done").toBeHidden()
    const late = await dialog.ariaSnapshot()
    expect(early, "a screen reader gets the whole text from the start").toBe(late)
    // The snapshot quotes and escapes some lines, so both sides drop quotes and backslashes.
    const plain = (s: string) => s.replace(/["\\]/g, "").replace(/\s+/g, " ").trim()
    for (const text of await dialog.locator('[data-part="scramble-real"]').allTextContents()) expect(plain(early)).toContain(plain(text))
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden(ENDS)

    const sizes = new Set((await stop()).frames.filter((f) => f.size).map((f) => f.size!.join("×")))
    expect([...sizes], "one size throughout").toHaveLength(1)
  })
})

import { aboutDialog, aboutKey, centre, near, press, recordFrames, scaleOf, waitScrambled, waitSettledOpen } from "./about-motion"
import { expect, test } from "./fixtures"

// @about's open and close with DL7 (the morph) and DL8 (the scramble) each on and off.
for (const morph of [true, false]) {
  for (const scramble of [true, false]) {
    test.describe(`@delight About with delight.morph ${morph ? "on" : "off"} and delight.scramble ${scramble ? "on" : "off"}`, () => {
      test("opens and closes with its motion, and gives focus back to the key", async ({ page, settings }, info) => {
        await settings({ "delight.morph": morph, "delight.scramble": scramble }, { tools: false })
        const key = aboutKey(page)
        const keyBox = (await key.boundingBox())!
        const stop = await recordFrames(page)
        await press(key, info)
        const dialog = aboutDialog(page)
        await expect(dialog).toBeVisible()
        await waitSettledOpen(page)
        if (scramble) await waitScrambled(page)
        await page.keyboard.press("Escape")
        await expect(dialog).toBeHidden()
        await expect(key).toBeFocused()

        const { frames } = await stop()
        const shown = frames.filter((f) => f.mounted && f.surface)
        expect(shown.some((f) => f.scrambling > 0), "the text scrambles in").toBe(scramble)
        const final = shown.find((f) => f.motion === "open")!.surface!
        const visible = shown.filter((f) => f.opacity > 0)
        if (!morph) {
          // AB2: a fade and a slight scale, in place.
          const scales = visible.map(scaleOf)
          expect(Math.max(...scales), "it scales slightly").toBeGreaterThan(1)
          expect(Math.max(...scales)).toBeLessThan(1.1)
          for (const f of visible) expect(Math.abs(centre(f.surface!).x - centre(final).x), "it stays in place").toBeLessThan(1)
          return
        }
        // DL7: the surface grows out of the key, so its first frame is far nearer the key's box than the dialog's.
        const first = visible[0].surface!
        expect(first.width, "starts near the key's size").toBeLessThan(keyBox.width + (final.width - keyBox.width) * 0.35)
        expect(Math.abs(centre(first).x - centre(keyBox).x), "starts at the key").toBeLessThan(Math.abs(centre(final).x - centre(keyBox).x) * 0.35)
        expect(visible.filter((f) => f.content > 0).every((f) => f.opacity === 1), "the content fades in over a whole surface").toBe(true)
        // A close plays it back into the key.
        expect(near(shown.at(-1)!.surface!, keyBox, 3), "ends on the key").toBe(true)
      })
    })
  }
}

test.describe("@delight About's scramble", () => {
  test("keeps the dialog's size from the first frame to the last, hides its copy and reads whole from the start", async ({ page, settings }, info) => {
    await settings({ "delight.scrambleMs": 3000 }, { tools: false })
    const stop = await recordFrames(page)
    await press(aboutKey(page), info)
    const dialog = aboutDialog(page)
    await expect(dialog).toBeVisible()
    const early = await dialog.ariaSnapshot()
    await expect(dialog.locator("[data-scrambling]"), "read mid-scramble").not.toHaveCount(0)
    for (const copy of await dialog.locator('[data-part="scramble-copy"]').all()) await expect(copy).toHaveAttribute("aria-hidden", "true")

    await waitSettledOpen(page)
    await waitScrambled(page)
    const late = await dialog.ariaSnapshot()
    expect(early, "a screen reader gets the whole text from the start").toBe(late)
    // The snapshot quotes and escapes some lines, so both sides drop quotes and backslashes.
    const plain = (s: string) => s.replace(/["\\]/g, "").replace(/\s+/g, " ").trim()
    for (const text of await dialog.locator('[data-part="scramble-real"]').allTextContents()) expect(plain(early)).toContain(plain(text))
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()

    const sizes = new Set((await stop()).frames.filter((f) => f.size).map((f) => f.size!.join("×")))
    expect([...sizes], "one size throughout").toHaveLength(1)
  })
})

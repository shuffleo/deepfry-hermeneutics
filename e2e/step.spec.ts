import { frameNumber, startOf } from "../src/model/timeline"
import { expect, expectNoSoundControls, test } from "./fixtures"
import { engine } from "./probes/engine"
import { timelineOf } from "./probes/timeline"

test.describe("@step", () => {
  // TL4: a press on a page wheel key steps one frame on every profile.
  test("the page wheel's keys step 20 frames each way, with the frame, the LCD and the wheel on each one", async ({ page, open, browserName }, info) => {
    const touch = !!info.project.use.hasTouch
    const timeout = browserName === "webkit" ? 30_000 : 5_000
    test.setTimeout(browserName === "webkit" ? 600_000 : 120_000)
    const e = engine(page)
    await open()
    await e.ready()
    const { tl } = await timelineOf(page)
    const wheel = page.getByRole("slider", { name: "Frames" })
    const lit = page.locator('[data-part="lcd"] [data-kit="lcd-lit"]')
    const keys = { 1: page.getByRole("button", { name: "Next page" }), [-1]: page.getByRole("button", { name: "Previous page" }) }
    const step = (dir: 1 | -1) => (touch ? keys[dir].tap() : keys[dir].click())

    let r = 1
    for (const dir of [1, -1] as const) {
      for (let i = 1; i <= 20; i++) {
        await step(dir)
        r += dir
        const at = startOf(tl, r)
        const what = `step ${i} ${dir > 0 ? "forward" : "back"} to R${r}`
        await expect.poll(() => e.position(), { message: what, timeout }).toMatchObject({ tag: "paused", at })
        await expect(lit, what).toHaveText(frameNumber(tl, at), { timeout })
        await expect(wheel, what).toHaveAttribute("aria-valuenow", String(r), { timeout })
      }
    }
    expect(r).toBe(1)
    expect((await e.transport()).filter((t) => t.type === "scrub-start"), "no press shuttled").toEqual([])
    await expectNoSoundControls(page)
  })

  test("Left and Right step a frame when no control holds the arrows", async ({ page, open, browserName }, info) => {
    test.skip(!!info.project.use.hasTouch, "touch profiles have no keyboard")
    const timeout = browserName === "webkit" ? 30_000 : 5_000
    const e = engine(page)
    await open()
    await e.ready()
    const { tl } = await timelineOf(page)
    for (const [key, r] of [
      ["ArrowRight", 2],
      ["ArrowRight", 3],
      ["ArrowLeft", 2],
    ] as const) {
      await page.keyboard.press(key)
      await expect.poll(() => e.position(), { message: `${key} to R${r}`, timeout }).toMatchObject({ tag: "paused", at: startOf(tl, r) })
    }
  })
})

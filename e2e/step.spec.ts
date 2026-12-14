import { frameNumber, frameText, startOf } from "../src/model/timeline"
import { expect, test } from "./fixtures"
import { engine } from "./probes/engine"
import { timeline, timelineOf } from "./probes/timeline"

test.describe("@step", () => {
  test("steps 20 frames each way, with the frame, the LCD and the value text on each one", async ({ page, open, media, browserName }, info) => {
    test.skip(media !== "image", "a step is the same cut in both modes, and @shuttle lands on a still in both")
    const touch = !!info.project.use.hasTouch
    const timeout = browserName === "webkit" ? 30_000 : 5_000
    test.setTimeout(browserName === "webkit" ? 600_000 : 120_000)
    const e = engine(page)
    await open()
    await e.ready()
    const { tl } = await timelineOf(page, media)
    const slider = timeline(page).slider
    const lit = page.locator('[data-part="lcd"] [data-kit="lcd-lit"]')
    const keys = { 1: page.getByRole("button", { name: "Next frame" }), [-1]: page.getByRole("button", { name: "Previous frame" }) }
    const step = (dir: 1 | -1) => (touch ? keys[dir].tap() : page.keyboard.press(dir > 0 ? "ArrowRight" : "ArrowLeft"))

    let r = 1
    for (const dir of [1, -1] as const) {
      for (let i = 1; i <= 20; i++) {
        await step(dir)
        r += dir
        const at = startOf(tl, r)
        const what = `step ${i} ${dir > 0 ? "forward" : "back"} to R${r}`
        await expect.poll(() => e.position(), { message: what, timeout }).toMatchObject({ tag: "paused", at })
        await expect(lit, what).toHaveText(frameNumber(tl, at), { timeout })
        await expect(slider, what).toHaveAttribute("aria-valuetext", frameText(tl, at), { timeout })
      }
    }
    expect(r).toBe(1)
  })
})

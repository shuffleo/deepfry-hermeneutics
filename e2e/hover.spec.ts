import type { Page } from "@playwright/test"
import { expect, pressSpace, test } from "./fixtures"
import { engine } from "./probes/engine"
import { ENDS, hover, imageBox, loupeKey, loupeProjects, onImage, waitShown } from "./probes/loupe"

// Sweeps across the image at height y and returns the largest push the field held after any step. The trail fades in
// wall time and software WebKit on CI draws about once a second, so a read after the whole sweep can follow a draw
// that has already faded it.
async function sweep(page: Page, y: number, steps = 20) {
  const b = await imageBox(page)
  const from = onImage(b, { x: 0.15, y })
  const to = onImage(b, { x: 0.85, y })
  await page.mouse.move(from.x, from.y)
  let peak = 0
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)
    peak = Math.max(peak, (await hover(page)).energy)
  }
  return peak
}

test.describe("@hover", () => {
  test.beforeEach(loupeProjects)

  test("a sweep breaks the picture into blocks under the pointer when enabled, and they settle back to nothing", async ({ page, settings }) => {
    await settings({ "hover.enabled": true }, { tools: false })
    await engine(page).ready()
    expect(await sweep(page, 0.5), "the sweep pushed the blocks").toBeGreaterThan(0)
    await expect.poll(async () => (await hover(page)).drawn, { ...ENDS, intervals: [16] }).toBe(true)
    await expect.poll(async () => hover(page), ENDS).toEqual({ on: true, energy: 0, drawn: false })
  })

  test("it runs while the picture plays", async ({ page, settings }) => {
    // The trail's decay is covered above and in the hover field unit tests. Keep displacement observable
    // between pointer steps even when a software-rendered frame takes a second.
    await settings({ "hover.enabled": true, "hover.trail": 0.99 }, { tools: false })
    const e = engine(page)
    await e.ready()
    await pressSpace(page)
    await expect.poll(async () => (await e.position()).tag).toBe("playing")
    expect(await sweep(page, 0.4), "the sweep pushed the blocks while playing").toBeGreaterThan(0)
    await pressSpace(page)
  })

  test("it is off while the loupe shows", async ({ page, settings }) => {
    await settings({ "hover.enabled": true }, { tools: false })
    await engine(page).ready()
    await loupeKey(page).click()
    await waitShown(page, { x: 0.5, y: 0.5 })
    await sweep(page, 0.1)
    expect(await hover(page)).toEqual({ on: false, energy: 0, drawn: false })
  })

  test("it is off under reduced motion", async ({ page, settings }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await settings({ "hover.enabled": true }, { tools: false })
    await engine(page).ready()
    await sweep(page, 0.5)
    expect(await hover(page)).toEqual({ on: false, energy: 0, drawn: false })
  })

  test("it is off by default", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    await sweep(page, 0.5)
    expect(await hover(page)).toEqual({ on: false, energy: 0, drawn: false })
  })
})

import type { Page } from "@playwright/test"
import { expect, test } from "./fixtures"
import { engine } from "./probes/engine"
import { ENDS, hover, imageBox, loupeKey, loupeProjects, onImage, waitShown } from "./probes/loupe"

async function sweep(page: Page, y: number) {
  const b = await imageBox(page)
  const from = onImage(b, { x: 0.15, y })
  const to = onImage(b, { x: 0.85, y })
  await page.mouse.move(from.x, from.y)
  await page.mouse.move(to.x, to.y, { steps: 20 })
}

test.describe("@hover", () => {
  test.beforeEach(loupeProjects)

  test("a sweep breaks the picture into blocks under the pointer, and they settle back to nothing", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    await sweep(page, 0.5)
    expect((await hover(page)).energy, "the sweep pushed the blocks").toBeGreaterThan(0)
    await expect.poll(async () => (await hover(page)).drawn, { ...ENDS, intervals: [16] }).toBe(true)
    await expect.poll(async () => hover(page), ENDS).toEqual({ on: true, energy: 0, drawn: false })
  })

  test("it runs while the picture plays", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    await page.getByRole("button", { name: "Play" }).click()
    await expect.poll(async () => (await e.position()).tag).toBe("playing")
    await sweep(page, 0.4)
    expect((await hover(page)).energy).toBeGreaterThan(0)
    await page.getByRole("button", { name: "Play" }).click()
  })

  test("it is off while the loupe shows", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    await loupeKey(page).click()
    await waitShown(page, { x: 0.5, y: 0.5 })
    await sweep(page, 0.1)
    expect(await hover(page)).toEqual({ on: false, energy: 0, drawn: false })
  })

  test("it is off under reduced motion", async ({ page, open }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await open()
    await engine(page).ready()
    await sweep(page, 0.5)
    expect(await hover(page)).toEqual({ on: false, energy: 0, drawn: false })
  })

  test("hover.enabled turns it off", async ({ page, settings }) => {
    await settings({ "hover.enabled": false }, { tools: false })
    await engine(page).ready()
    await sweep(page, 0.5)
    expect(await hover(page)).toEqual({ on: false, energy: 0, drawn: false })
  })
})

import { expect, test } from "./fixtures"

test.describe("@smoke", () => {
  test("the editor shows its title", async ({ page, open }) => {
    await open()
    await expect(page).toHaveTitle("HK-Maxxing")
    await expect(page.getByRole("heading", { level: 1, name: "HK-Maxxing" })).toBeVisible()
  })

  test("nothing overflows sideways", async ({ page, open }) => {
    await open()
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    const { scrollWidth, clientWidth } = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement
      return { scrollWidth, clientWidth }
    })
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
  })

  test("the viewport meta is exact", async ({ page, open }) => {
    await open()
    const metas = page.locator('meta[name="viewport"]')
    await expect(metas).toHaveCount(1)
    await expect(metas).toHaveAttribute("content", "width=device-width, initial-scale=1, viewport-fit=cover")
  })

  test("every button is at least 40 × 40", async ({ page, open }) => {
    await open({ devmode: "true" })
    await expect(page.getByRole("button", { name: "Developer mode" })).toBeVisible()
    const buttons = page.getByRole("button")
    expect(await buttons.count()).toBeGreaterThan(1)
    for (const box of await buttons.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(box.width).toBeGreaterThanOrEqual(40)
      expect(box.height).toBeGreaterThanOrEqual(40)
    }
  })
})

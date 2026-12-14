import path from "node:path"
import type { Page } from "@playwright/test"
import { devChunks, readChunkReport } from "../vite-plugins/chunk-report"
import { DEFAULTS } from "../src/settings/file"
import { GROUPS } from "../src/settings/spec"
import { expect, expectNoSoundControls, test } from "./fixtures"

const DEV_FILES = devChunks(readChunkReport(path.resolve(import.meta.dirname, ".."))).map((c) => `/${c.file}`)

function themeL(page: Page) {
  return page
    .locator('[data-skin="hardware"]')
    .first()
    .evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--theme-l")))
}

test.describe("@devmode", () => {
  test("without the flag there is no key and no dev chunk is requested", async ({ page, open }) => {
    expect(DEV_FILES.length).toBeGreaterThan(0)
    const requested: string[] = []
    page.on("request", (r) => requested.push(new URL(r.url()).pathname))
    await open()
    await expect(page.getByRole("heading", { level: 1, name: "HK-Maxxing" })).toBeVisible()
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("button", { name: "Developer mode" })).toHaveCount(0)
    expect(requested.filter((p) => DEV_FILES.includes(p))).toEqual([])
  })

  test("without the flag a saved value is ignored", async ({ page, settings }) => {
    await settings({ "look.keyL": 0.5 }, { devmode: false })
    await expect(page.getByRole("heading", { level: 1, name: "HK-Maxxing" })).toBeVisible()
    expect(await themeL(page)).toBe(DEFAULTS["look.keyL"])
    await expect(page.getByRole("button", { name: "Developer mode" })).toHaveCount(0)
  })

  test("with the flag the key opens Stats.js and the pane, and the pane collapses", async ({ page, open }) => {
    await open({ devmode: "true" })
    const key = page.locator('[data-region="top"], [data-part="transport"]').getByRole("button", { name: "Developer mode" })
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await expect(page.locator('[data-dev="stats"]')).toHaveCount(0)

    await key.click()
    await expect(key).toHaveAttribute("aria-pressed", "true")
    await expect(page.locator('[data-dev="stats"]')).toBeVisible()
    await expect(page.locator('[data-dev="stats"] canvas')).toHaveCount(await page.evaluate(() => ("memory" in performance ? 5 : 4)))
    const pane = page.locator('[data-dev="pane"]')
    await expect(pane).toBeVisible()

    const folders = pane.locator(".tp-rotv_c > .tp-fldv")
    await expect(folders.locator("> .tp-fldv_b .tp-fldv_t")).toHaveText(GROUPS.map((g) => g.title))
    await expect(pane.locator(".tp-rotv_c > .tp-fldv.tp-fldv-expanded")).toHaveCount(0)

    await page.getByRole("button", { name: "Hide settings" }).click()
    await expect(pane).toBeHidden()
    await page.getByRole("button", { name: "Show settings" }).click()
    await expect(pane).toBeVisible()

    await page.reload()
    await expect(pane).toBeVisible()
    await expect(key).toHaveAttribute("aria-pressed", "true")
    await page.getByRole("button", { name: "Hide settings" }).click()
    await key.click()
    await expect(page.locator('[data-dev="stats"]')).toHaveCount(0)
    await expect(pane).toHaveCount(0)
  })

  test("the pane has no Audio or Video folder and no row for sound, video or seams", async ({ page, open }) => {
    await open({ devmode: "true" })
    await page.getByRole("button", { name: "Developer mode" }).click()
    const pane = page.locator('[data-dev="pane"]')
    await expect(pane).toBeVisible()
    const folders = await pane.locator(".tp-fldv_t").allTextContents()
    expect(folders.length).toBeGreaterThan(0)
    expect(folders.filter((t) => /audio|video|sound/i.test(t))).toEqual([])
    const rows = await pane.locator(".tp-lblv_l").allTextContents()
    expect(rows.length).toBeGreaterThan(100)
    expect(rows.filter((t) => /\b(audio|video|sound|mute|volume|seam|clip|gain|meter)s?\b/i.test(t))).toEqual([])
    await expectNoSoundControls(page)
  })
})

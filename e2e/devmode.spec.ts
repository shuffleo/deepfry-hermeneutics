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
    await expect(page.getByRole("heading", { level: 1, name: "Deepfry Hermeneutics" })).toBeVisible()
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("button", { name: "Developer mode" })).toHaveCount(0)
    expect(requested.filter((p) => DEV_FILES.includes(p))).toEqual([])
  })

  test("without the flag a saved value is ignored", async ({ page, settings }) => {
    await settings({ "look.keyL": 0.5 }, { devmode: false })
    await expect(page.getByRole("heading", { level: 1, name: "Deepfry Hermeneutics" })).toBeVisible()
    expect(await themeL(page)).toBe(DEFAULTS["look.keyL"])
    await expect(page.getByRole("button", { name: "Developer mode" })).toHaveCount(0)
  })

  // DV2, DV4: the split arrangement's chevron at the right edge slides the side pane in and rides its edge; the sheet
  // arrangement's DEV in the top bar raises the pane as a bottom sheet.
  test("the key controls developer mode and the mobile drawer can be dismissed independently", async ({ page, open }) => {
    await open({ devmode: "true" })
    const sheet = (await page.locator("[data-layout]").getAttribute("data-layout")) === "sheet"
    // The pane has a Developer mode folder too; the key is the toggle.
    const key = (sheet ? page.locator('[data-region="top"]') : page).getByRole("button", { name: "Developer mode" }).and(page.locator("[aria-pressed]"))
    const stats = page.locator('[data-dev="stats"]')
    const pane = page.locator('[data-dev="pane"]')
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await expect(stats).toHaveCount(0)
    const viewport = page.viewportSize()!
    if (!sheet) {
      const box = (await key.boundingBox())!
      expect(box.width, "a 40 px key").toBeCloseTo(40, 0)
      expect(box.height, "a 40 px key").toBeCloseTo(40, 0)
      expect(viewport.width - (box.x + box.width), "at the right edge").toBeLessThanOrEqual(16)
      expect(Math.abs(box.y + box.height / 2 - viewport.height / 2), "vertically centred").toBeLessThanOrEqual(2)
    }

    await key.click()
    await expect(key).toHaveAttribute("aria-pressed", "true")
    await expect(stats).toBeVisible()
    await expect(page.locator('[data-dev="stats"] canvas')).toHaveCount(await page.evaluate(() => ("memory" in performance ? 5 : 4)))
    await expect(pane).toBeVisible()
    await expect(pane).toHaveAttribute("data-side", sheet ? "bottom" : "right")
    // The settings' Tweakpane, not the Labels folder's in the findings section above it.
    const settings = pane.locator("[data-pane-body] > [data-pane-tweakpane]")
    const folders = settings.locator(".tp-rotv_c > .tp-fldv")
    await expect(folders.locator("> .tp-fldv_b .tp-fldv_t")).toHaveText(GROUPS.map((g) => g.title))
    await expect(settings.locator(".tp-rotv_c > .tp-fldv.tp-fldv-expanded")).toHaveCount(0)
    const edges = async () => {
      const k = (await key.boundingBox())!
      const p = (await pane.boundingBox())!
      return { paneRight: Math.round(p.x + p.width), paneBottom: Math.round(p.y + p.height), keyRight: Math.round(k.x + k.width), paneLeft: Math.round(p.x) }
    }
    if (sheet) await expect.poll(async () => (await edges()).paneBottom, "the sheet rests on the bottom edge").toBe(viewport.height)
    else {
      await expect.poll(async () => (await edges()).paneRight, "the pane slid in to the right edge").toBe(viewport.width)
      const { keyRight, paneLeft } = await edges()
      expect(paneLeft - keyRight, "the key rides the pane's edge").toBeGreaterThanOrEqual(0)
      expect(paneLeft - keyRight, "the key rides the pane's edge").toBeLessThanOrEqual(16)
    }

    await page.reload()
    await expect(pane).toBeVisible()
    await expect(key).toHaveAttribute("aria-pressed", "true")
    if (sheet) {
      await page.getByRole("button", { name: "Hide settings" }).click()
      await expect(pane).toBeHidden()
      await expect(key).toHaveAttribute("aria-pressed", "true")
      await expect(stats).toBeVisible()
    }
    await key.click()
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await expect(stats).toHaveCount(0)
    await expect(pane).toBeHidden()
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

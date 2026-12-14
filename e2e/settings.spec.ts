import { readFile } from "node:fs/promises"
import type { Page } from "@playwright/test"
import { DEFAULTS, parseSettingsText } from "../src/settings/file"
import { registry } from "../src/settings/registry"
import { paneLabel } from "../src/settings/spec"
import { expect, expectNoSoundControls, test } from "./fixtures"

const KEY = "look.keyL"
const SAVED = 0.5

function themeL(page: Page) {
  return page
    .locator('[data-skin="hardware"]')
    .first()
    .evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--theme-l")))
}

test.describe("@settings", () => {
  test("a value survives export, reset and import", async ({ page, settings }) => {
    expect(DEFAULTS[KEY]).not.toBe(SAVED)
    await settings({ [KEY]: SAVED })
    const pane = page.locator('[data-dev="pane"]')
    await expect(pane).toBeVisible()
    await expect.poll(() => themeL(page)).toBe(SAVED)

    const [download] = await Promise.all([page.waitForEvent("download"), pane.getByRole("button", { name: "Download", exact: true }).click()])
    expect(download.suggestedFilename()).toMatch(/^hk-maxxing-settings-\d{4}-\d{2}-\d{2}\.json$/)
    const text = await readFile(await download.path(), "utf8")
    expect(JSON.parse(text)).toMatchObject({ schema: 1, values: { [KEY]: SAVED }, changed: [KEY] })

    await pane.getByRole("button", { name: "Reset" }).click()
    await expect.poll(() => themeL(page)).toBe(DEFAULTS[KEY])

    await pane.getByRole("button", { name: "Import" }).click()
    await pane.getByLabel("Settings file").fill(text)
    await pane.getByRole("button", { name: "Apply" }).click()
    await expect.poll(() => themeL(page)).toBe(SAVED)
    // The settings' status, not the findings' one above it.
    await expect(pane.locator("[data-pane-body] > [role=status]")).toContainText(paneLabel(registry[KEY]))

    await page.reload()
    await expect.poll(() => themeL(page)).toBe(SAVED)
  })

  test("an imported file with typos lists every error and changes nothing", async ({ page, settings }) => {
    const typo = JSON.stringify({ schema: 1, values: { "look.keyL": 5, "look.haptics": "yes", "look.keyLL": 0.3 } })
    const parsed = parseSettingsText(typo)
    if (parsed.ok) throw new Error("the typo file should not parse")
    expect(parsed.errors).toHaveLength(3)

    await settings({})
    const pane = page.locator('[data-dev="pane"]')
    await pane.getByRole("button", { name: "Import" }).click()
    await pane.getByLabel("Choose a file").setInputFiles({ name: "typo.json", mimeType: "application/json", buffer: Buffer.from(typo) })
    await expect(pane.getByRole("alert").getByRole("listitem")).toHaveText(parsed.errors)
    expect(await themeL(page)).toBe(DEFAULTS[KEY])
  })

  test("an imported file with the removed audio and seam rows names each as not a setting", async ({ page, settings }) => {
    const old = JSON.stringify({ schema: 1, values: { "audio.gain": 0.7, "seam.fadeMs": 80 } })
    await settings({})
    const pane = page.locator('[data-dev="pane"]')
    await expect(pane).toBeVisible()
    await expectNoSoundControls(page)
    await pane.getByRole("button", { name: "Import" }).click()
    await pane.getByLabel("Choose a file").setInputFiles({ name: "old.json", mimeType: "application/json", buffer: Buffer.from(old) })
    await expect(pane.getByRole("alert").getByRole("listitem")).toHaveText(["audio.gain: not a setting", "seam.fadeMs: not a setting"])
  })

  test("Copy puts the export on the clipboard", async ({ page, settings, browserName, context }) => {
    test.skip(browserName !== "chromium", "only Chromium lets Playwright read the clipboard")
    await context.grantPermissions(["clipboard-read", "clipboard-write"])
    await settings({ [KEY]: SAVED })
    await page.locator('[data-dev="pane"]').getByRole("button", { name: "Copy", exact: true }).click()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(parseSettingsText(copied)).toEqual({ ok: true, values: expect.objectContaining({ [KEY]: SAVED }) })
  })
})

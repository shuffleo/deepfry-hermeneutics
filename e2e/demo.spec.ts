import { DEMO_KEYS, DEMO_ROWS } from "../src/demo/settings.ts"
import { paneLabel } from "../src/settings/spec.ts"
import { demoPageFor, expect, pressSpace, test, VIEW } from "./fixtures"
import { engine } from "./probes/engine"

const DEMO_LABELS = DEMO_KEYS.map((k) => paneLabel(DEMO_ROWS[k]))

test.describe("@demo", () => {
  test("/demo/ and /demo/reel/ draw their timelines on the analyzer's stage and link to each other", async ({ page, demo }) => {
    await demo("/demo/")
    await expect(page.locator('[data-part="strip"]')).toBeVisible()
    await expect(page.locator('[data-part="pagewheel"]')).toHaveCount(0)
    const nav = page.getByRole("navigation", { name: "Demos" })
    await expect(nav.getByRole("link", { name: "Strip" })).toHaveAttribute("aria-current", "page")
    await nav.getByRole("link", { name: "Reel" }).click()
    await expect(page).toHaveURL(new RegExp(`/demo/reel/\\?v=${VIEW}$`))
    await expect(page.locator('[data-part="reel"]')).toBeVisible()
    await expect(nav.getByRole("link", { name: "Reel" })).toHaveAttribute("aria-current", "page")
  })

  test("the demos keep a PLAY toggle, and Space plays there too", async ({ page, demo }, info) => {
    const e = engine(page)
    await demo(demoPageFor(info))
    await e.ready()
    const play = page.getByRole("button", { name: "Play" })
    await expect(play).toHaveText("PLAY", { useInnerText: true })
    await pressSpace(page)
    await expect.poll(async () => (await e.position()).tag).toBe("playing")
    await expect(play).toHaveAttribute("aria-pressed", "true")
    await pressSpace(page)
    await expect.poll(async () => (await e.position()).tag).toBe("paused")
  })

  test("?devmode=true shows the demo's rows in a pane of their own, and the analyzer's pane lists none of them", async ({ page, demo, open }) => {
    await demo("/demo/", { settings: { "dev.paneOpen": true } })
    const demoPane = page.getByRole("complementary", { name: "Demo settings" })
    await expect(demoPane).toBeVisible()
    const demoRows = await demoPane.locator(".tp-lblv_l").allTextContents()
    for (const label of DEMO_LABELS) expect(demoRows.some((r) => r.startsWith(label)), label).toBe(true)

    // dev.paneOpen, seeded on above, opens the analyzer's pane too until the key is first pressed. The pane has a
    // Developer mode folder too; the key is the toggle.
    await open({ devmode: "true" })
    const key = page.getByRole("button", { name: "Developer mode" }).and(page.locator("[aria-pressed]"))
    if ((await key.getAttribute("aria-pressed")) !== "true") await key.click()
    const pane = page.locator('[data-dev="pane"]')
    await expect(pane).toBeVisible()
    const rows = await pane.locator(".tp-lblv_l").allTextContents()
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.filter((r) => DEMO_LABELS.some((label) => r.startsWith(label)))).toEqual([])
  })
})

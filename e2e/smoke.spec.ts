import { parseManifest, parseRegistry } from "../src/model/schema"
import { expect, expectNoSoundControls, pressSpace, soundsStarted, test, VIEW } from "./fixtures"
import { engine } from "./probes/engine"

test.describe("@smoke", () => {
  test("loads its view by ?v=", async ({ page, open }) => {
    await open()
    await expect(page.locator("[data-view]")).toHaveAttribute("data-view", VIEW)
  })

  test("the registry lists the one view, and its manifest parses with stills only", async ({ request }) => {
    const registry = parseRegistry(await (await request.get("/media/registry.json")).json())
    expect(registry.views.map((v) => v.V_Key)).toEqual([VIEW])
    for (const v of registry.views) {
      const json = await (await request.get(`/media/${v.V_Manifest}`)).json()
      expect(Object.keys(json.view)).not.toContain("V_Mode")
      expect(Object.keys(json)).not.toContain("audio")
      expect(json.transitions.filter((t: object) => "T_Clip" in t)).toEqual([])
      const m = parseManifest(json)
      expect(m.frames).toHaveLength(m.view.V_Rounds)
      for (const f of [m.frames[0]!, m.frames.at(-1)!]) {
        for (const src of Object.values(f.F_Src)) expect((await request.head(`/media/${src}`)).headers()["content-type"]).toBe("image/webp")
      }
    }
  })

  // Space is the page's shortcut, not a press on a kit key, so it plays without the kit's press sound.
  test("Space plays with no mute key, no level meter, no video and no sound", async ({ page, open }) => {
    const e = engine(page)
    await open()
    await expect(page.locator("[data-layout]")).toBeVisible()
    await e.ready()
    await expectNoSoundControls(page)
    await pressSpace(page)
    await expect.poll(async () => (await e.position()).tag).toBe("playing")
    await page.waitForTimeout(1500)
    expect(await soundsStarted(page), "sounds from Space or while it played").toEqual([])
    await pressSpace(page)
    await expect.poll(async () => (await e.position()).tag).toBe("paused")
    expect(await soundsStarted(page), "sounds from Space").toEqual([])
    await expectNoSoundControls(page)
  })

  test("the contact sheet shows the master beside each quality", async ({ page }) => {
    await page.goto("/dev/contact-sheet/")
    await expect(page.getByRole("heading", { level: 1, name: "Contact sheet" })).toBeVisible()
    const crops = page.locator("[data-crop] img")
    await expect(crops.first()).toBeVisible()
    expect(await crops.count()).toBeGreaterThanOrEqual(8)
    await expect.poll(() => crops.evaluateAll((imgs) => (imgs as HTMLImageElement[]).every((i) => i.complete && i.naturalWidth > 0))).toBe(true)
  })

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

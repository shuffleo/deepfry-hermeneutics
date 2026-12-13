import { parseManifest, parseRegistry } from "../src/model/schema"
import { expect, test, VIEWS } from "./fixtures"

test.describe("@smoke", () => {
  test("loads its view by ?v=", async ({ page, open, media }) => {
    await open()
    const view = page.locator("[data-view]")
    await expect(view).toHaveAttribute("data-view", VIEWS[media])
    await expect(view).toHaveAttribute("data-mode", media)
  })

  test("the registry lists both views, and both manifests parse", async ({ request, media }) => {
    test.skip(media === "video", "the registry is the same in both modes")
    const registry = parseRegistry(await (await request.get("/media/registry.json")).json())
    expect(registry.views.map((v) => [v.V_Key, v.V_Mode])).toEqual([
      [VIEWS.image, "image"],
      [VIEWS.video, "video"],
    ])
    for (const v of registry.views) {
      const m = parseManifest(await (await request.get(`/media/${v.V_Manifest}`)).json())
      expect(m.frames).toHaveLength(m.view.V_Rounds)
      for (const f of [m.frames[0]!, m.frames.at(-1)!]) {
        for (const src of Object.values(f.F_Src)) expect((await request.head(`/media/${src}`)).headers()["content-type"]).toBe("image/webp")
      }
      if (v.V_Mode === "video") {
        const fwd = m.transitions[0]!.T_Clip!.C_Src.fwd!
        expect((await request.head(`/media/${fwd}`)).headers()["content-type"]).toBe("video/mp4")
      }
    }
  })

  test("the contact sheet shows the master beside each quality", async ({ page, media }) => {
    test.skip(media === "video", "the page is the same in both modes")
    await page.goto("/dev/contact-sheet/")
    await expect(page.getByRole("heading", { level: 1, name: "Contact sheet" })).toBeVisible()
    const crops = page.locator("[data-crop] img")
    await expect(crops.first()).toBeVisible()
    expect(await crops.count()).toBeGreaterThanOrEqual(8)
    await expect.poll(() => crops.evaluateAll((imgs) => (imgs as HTMLImageElement[]).every((i) => i.complete && i.naturalWidth > 0))).toBe(true)
  })

  test("the clips page shows three synthetic clips", async ({ page, request, media }) => {
    test.skip(media === "video", "the page is the same in both modes")
    await page.goto("/dev/clips/")
    await expect(page.getByRole("heading", { level: 1, name: "Synthetic clips" })).toBeVisible()
    const videos = page.locator("video")
    await expect(videos).toHaveCount(3)
    for (const src of await videos.evaluateAll((els) => els.map((v) => (v as HTMLVideoElement).getAttribute("src")!))) {
      expect((await request.head(src)).headers()["content-type"]).toBe("video/mp4")
    }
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

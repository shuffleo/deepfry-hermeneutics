import { existsSync } from "node:fs"
import { parseManifest, parseRegistry } from "../src/model/schema"
import { expect, expectNoSoundControls, pressSpace, soundsStarted, test, VIEW } from "./fixtures"
import { engine } from "./probes/engine"

test.describe("@smoke", () => {
  test("loads its view by ?v=", async ({ page, open }) => {
    await open()
    await expect(page.locator("[data-view]")).toHaveAttribute("data-view", VIEW)
  })

  test("the registry lists the three source views and their manifests parse with stills only", async ({ request }) => {
    const registry = parseRegistry(await (await request.get("/media/registry.json")).json())
    expect(registry.views.map((v) => v.V_Key)).toEqual([VIEW, "hk.gpt-image", "hk.krea"])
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

  test("Space plays with frame clicks and no audio controls or video", async ({ page, open }) => {
    const e = engine(page)
    await open()
    await expect(page.locator("[data-layout]")).toBeVisible()
    await e.ready()
    await expectNoSoundControls(page)
    await pressSpace(page)
    await expect.poll(async () => (await e.position()).tag).toBe("playing")
    await expect.poll(async () => (await soundsStarted(page)).length).toBeGreaterThan(0)
    await pressSpace(page)
    await expect.poll(async () => (await e.position()).tag).toBe("paused")
    await expectNoSoundControls(page)
  })

  test("the contact sheet shows the master beside each quality", async ({ page }) => {
    test.skip(process.env.HKM_MEDIA_CATALOG === "1" && !existsSync("dist/dev-media/contact-sheet/sheet.json"),
      "The offline contact sheet is generated only when local originals are available.")
    await page.goto("/dev/contact-sheet/")
    await expect(page.getByRole("heading", { level: 1, name: "Contact sheet" })).toBeVisible()
    const crops = page.locator("[data-crop] img")
    await expect(crops.first()).toBeVisible()
    expect(await crops.count()).toBeGreaterThanOrEqual(8)
    await expect.poll(() => crops.evaluateAll((imgs) => (imgs as HTMLImageElement[]).every((i) => i.complete && i.naturalWidth > 0))).toBe(true)
  })

  test("the editor shows its title", async ({ page, open }) => {
    await open()
    await expect(page).toHaveTitle("Deepfry Hermeneutics")
    await expect(page.getByRole("heading", { level: 1, name: "Deepfry Hermeneutics" })).toBeVisible()
  })

  test("the model selector uses the three project display names", async ({ page, open }) => {
    await open()
    const models = page.locator('[data-part="model-control"]')
    await expect(models.getByRole("radio", { name: /^Nano Banana$/i })).toBeVisible()
    await expect(models.getByRole("radio", { name: /^GPT Image$/i })).toBeVisible()
    await expect(models.getByRole("radio", { name: /^Krea$/i })).toBeVisible()
    await expect(models.getByRole("radio")).toHaveCount(3)
  })

  test("Notes is hidden by default for every model, including after switching", async ({ page, open, browserName }) => {
    test.slow(browserName === "webkit", "two model switches can each need several seconds of software rendering")
    await open({ devmode: "false" })
    const models = page.locator('[data-part="model-control"]')
    const editor = page.locator('[data-part="editor"]')
    for (const [name, key] of [["Nano Banana", VIEW], ["GPT Image", "hk.gpt-image"], ["Krea", "hk.krea"]]) {
      if (key !== VIEW) await models.getByRole("radio", { name, exact: true }).click()
      await expect(editor).toHaveAttribute("data-view", key!)
      const raise = page.getByRole("button", { name: "Show the analysis" })
      if (await raise.isVisible()) await raise.click()
      await expect(page.getByRole("radio", { name: "Notes", exact: true })).toHaveCount(0)
      await expect(page.getByRole("list", { name: "Findings", includeHidden: true })).toHaveCount(0)
      const close = page.locator('[data-part="sheet-key"][aria-expanded="true"]')
      if (await close.isVisible()) await close.click()
    }
  })

  test("Logs show the shared prompt sequence for GPT Image and Krea", async ({ page, open, request }) => {
    const registry = parseRegistry(await (await request.get("/media/registry.json")).json())
    const nano = registry.views.find(v => v.V_Key === VIEW)!
    const source = parseManifest(await (await request.get(`/media/${nano.V_Manifest}`)).json())
    for (const [view, count] of [["hk.gpt-image", 177], ["hk.krea", 365]] as const) {
      await open({ v: view })
      const raise = page.getByRole("button", { name: "Show the analysis" })
      await expect(raise.or(page.locator('[data-part="panel-card"]'))).toBeVisible()
      if (await raise.isVisible()) await raise.click()
      const data = page.getByRole("radio", { name: "Data", exact: true })
      if (await data.isVisible()) await data.click()
      await page.getByRole("tab", { name: "Logs" }).click()
      await expect(page.getByRole("list", { name: "Prompts" }).locator('[data-part="row-text"]'))
        .toHaveText(source.frames.slice(0, count).map(f => f.F_Prompt))
    }
  })

  test("turning on developer mode reveals Notes without opting the public in", async ({ page, open, browserName }) => {
    test.slow(browserName === "webkit", "lazy developer tools and the finding editor can both be slow on software WebKit")
    await open({ devmode: "true", v: "hk.krea" })
    const key = page.getByRole("button", { name: "Developer mode", exact: true })
      .and(page.locator("button[aria-pressed]"))
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await expect(page.getByRole("list", { name: "Findings" })).toHaveCount(0)
    const sheet = await page.locator('[data-part="panel-sheet"]').count() > 0
    await key.click()
    if (sheet) await page.getByRole("button", { name: "Hide settings" }).click()
    const raise = page.getByRole("button", { name: "Show the analysis" })
    if (await raise.isVisible()) await raise.click()
    const notes = page.getByRole("radio", { name: "Notes", exact: true })
    if (await page.getByRole("radio", { name: "Data", exact: true }).isVisible()) {
      await notes.click()
      await expect(notes).toBeChecked()
      await expect(page.getByRole("list", { name: "Findings" })).toHaveCount(1)
    } else {
      await page.getByRole("button", { name: "Bbox" }).click()
      await page.getByRole("button", { name: "Record a finding" }).click()
      const field = page.locator('[data-part="finding-field"]')
      await field.fill("A private Krea finding")
      await field.press("Enter")
      await expect(field).toHaveCount(0)
      await page.getByRole("button", { name: "Bbox" }).click()
      await expect(page.getByRole("list", { name: "Findings" })).toContainText("A private Krea finding")
    }
    const close = page.locator('[data-part="sheet-key"][aria-expanded="true"]')
    if (await close.isVisible()) await close.click()
    await key.click()
    await expect(page.getByRole("list", { name: "Findings", includeHidden: true })).toHaveCount(0)
  })

  test("model labels fit their stops on a narrow phone", async ({ page, open }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    for (const devmode of ["false", "true"]) {
      await open({ devmode })
      if (devmode === "true") await expect(page.getByRole("button", { name: "Developer mode" })).toBeVisible()
      const models = page.locator('[data-part="model-control"]').getByRole("radio")
      await expect(models).toHaveCount(3)
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      for (const { name, left, right } of await models.evaluateAll((stops) => stops.map((stop) => {
        const text = document.createRange()
        text.selectNodeContents(stop)
        const label = text.getBoundingClientRect()
        const hit = stop.getBoundingClientRect()
        return { name: stop.textContent, left: label.left - hit.left, right: hit.right - label.right }
      }))) {
        expect(left, `${name} fits on the left with devmode=${devmode}`).toBeGreaterThanOrEqual(-1)
        expect(right, `${name} fits on the right with devmode=${devmode}`).toBeGreaterThanOrEqual(-1)
      }
    }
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

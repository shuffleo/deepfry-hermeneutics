import { expect, test, VIEW } from "./fixtures"
import { manifestOf } from "./probes/engine"
import { outro } from "./probes/outro"

// OT8: the stack-grid outro, as a demo over the strip. Frame 01 lands twice, on the stage and on its tile.
test.describe("@demo @outro", () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === "webkit", "WebKit draws the outro's layer about once a second here")
  })

  test("stack-grid gathers the frames off the stage and the tiles, rests, and deals them back on Deal", async ({ page, demo }) => {
    test.setTimeout(240_000)
    const m = await manifestOf(page, VIEW)
    // Keep every plane, but shorten the choreography for software-rendered CI.
    await demo("/demo/outro/", { demo: {
      "outro.stack-grid.gridMs": 100,
      "outro.stack-grid.clusterMs": 100,
      "outro.stack-grid.dealMs": 100,
      "outro.stack-grid.spread": 0,
    } })
    const keys = page.locator('[data-part="demo-outro-keys"]')
    const editor = page.locator('[data-part="editor"]')
    const layer = outro(page)
    await expect(page.getByRole("link", { name: "Outro" })).toHaveAttribute("aria-current", "page")
    await expect(keys).toHaveAttribute("data-step", "resting", { timeout: 60_000 })
    expect(await layer.probe()).toMatchObject({ planes: m.frames.length + 1, moment: "rest", disposed: false })
    await expect(editor).toHaveAttribute("data-outro", "")
    await expect(layer.canvas).toHaveCount(1)

    await page.getByRole("button", { name: "Deal" }).click()
    await expect(keys).toHaveAttribute("data-step", "landed", { timeout: 60_000 })
    const probe = (await layer.probe())!
    expect(probe).toMatchObject({ disposed: true, moment: "landed", memory: { geometries: 0, textures: 0 } })
    expect([...probe.landed].sort((a, b) => String(a).localeCompare(String(b), "en", { numeric: true }))).toEqual([...m.frames.map((f) => f.F_Round), "stage"])
    await expect(layer.canvas).toHaveCount(0)
    await expect(editor).not.toHaveAttribute("data-outro")
    await expect(page.locator("[data-tile]").first()).toBeVisible()

    await page.getByRole("button", { name: "Replay outro" }).click()
    await expect(keys).toHaveAttribute("data-step", "resting", { timeout: 60_000 })
  })
})

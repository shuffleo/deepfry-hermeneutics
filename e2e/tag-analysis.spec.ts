import { expect, test, VIEW } from "./fixtures"
import { manifestOf } from "./probes/engine"
import { key, panel, sheetSettled, showPanel } from "./probes/panel"

test.describe("@tag-analysis", () => {
  test.use({ bboxEnabled: true })
  for (const manual of [false, true]) {
    test(`mobile Tags temporarily reveals boxes, preserving manual BBOX ${manual ? "on" : "off"}`, async ({ page, open }) => {
      await open()
      const editor = page.locator('[data-part="editor"][data-layout]')
      await expect(editor).toBeVisible()
      test.skip(await editor.getAttribute("data-layout") !== "sheet", "bottom sheet only")
      const boxes = page.locator('[data-part="box"]')
      const expectBoxes = async (visible: boolean) => {
        if (visible) await expect(boxes.first()).toBeAttached()
        else await expect(boxes).toHaveCount(0)
      }
      if (manual) await key(page, "Bbox").click()
      await expectBoxes(manual)
      await showPanel(page, "Tags")
      await expectBoxes(true)
      await expect(page.getByRole("radio", { name: "Notes", exact: true })).toHaveCount(0)
      await showPanel(page, "Data")
      await expectBoxes(manual)
      await showPanel(page, "Tags")
      await panel(page).close.click()
      await sheetSettled(page)
      await expectBoxes(manual)
      await expect(key(page, "Bbox")).toHaveAttribute("aria-pressed", String(manual))
      await showPanel(page, "Tags")
      await expectBoxes(true)
    })
  }

  test("separates the visualisation and figures, and filters counts by category", async ({ page, open }) => {
    const manifest = await manifestOf(page, VIEW)
    const reviewed = manifest.view.V_ReviewedRounds ?? manifest.view.V_Rounds
    await open()
    const editor = page.locator('[data-part="editor"][data-layout]')
    await expect(editor).toBeVisible()
    const split = await editor.getAttribute("data-layout") === "split"
    const desktop = split && await editor.getAttribute("data-device") === "desktop"
    if (desktop) {
      await expect(page.getByRole("tablist", { name: "Measures" })).toBeVisible()
      await expect(page.getByLabel("Current frame tag counts")).toBeVisible()
      await expect(key(page, "Bbox")).toHaveAttribute("aria-pressed", "false")
      await key(page, "Bbox").click()
    } else {
      if (!split) {
        await panel(page).raise.click()
        await sheetSettled(page)
      }
      await expect(page.getByRole("radio", { name: "Tags", exact: true })).toHaveAttribute("aria-checked", "true")
    }
    const analysis = page.getByRole("region", { name: "Tag analysis" })
    const chartDisplay = analysis.locator('[data-tag-visualization]')
    const figuresDisplay = analysis.locator('[data-tag-figures]')
    await expect(figuresDisplay).toBeVisible()
    if (!desktop) {
      // One LCD fills the sheet/card's entire Tags page. No invisible scope,
      // category filter, line buttons or second scroll area should survive.
      await expect(chartDisplay).toHaveCount(0)
      await expect(analysis.locator('[data-kit="display"]')).toHaveCount(1)
      await expect(analysis.locator('[data-kit="scroll-area-viewport"]')).toHaveCount(1)
      await expect(analysis.getByLabel("Current frame tag counts")).toBeVisible()
      await expect(figuresDisplay.locator('[data-part="tag-figure-toggle"]')).toHaveCount(0)
      const [bounds, figures] = await Promise.all([analysis.boundingBox(), figuresDisplay.boundingBox()])
      expect(figures!.height).toBeCloseTo(bounds!.height, 0)
      expect(figures!.y).toBeCloseTo(bounds!.y, 0)
      const viewport = figuresDisplay.locator('[data-kit="scroll-area-viewport"]')
      await expect(viewport).toBeVisible()
      await viewport.evaluate(el => el.scrollTo({ top: el.scrollHeight }))
      const last = figuresDisplay.locator('[data-part="readout"]').last()
      await expect(last).toBeInViewport()
      await showPanel(page, "Data")
      await expect(analysis).toBeHidden()
      await expect(page.getByRole("tablist", { name: "Measures" })).toBeVisible()
      return
    }
    if (reviewed < manifest.view.V_Rounds) {
      await expect(chartDisplay).toBeVisible()
      await expect(page.getByRole("tablist", { name: "Measures" })).toBeHidden()
      await expect(chartDisplay.getByRole("tab", { name: "Current frame" })).toHaveAttribute("aria-selected", "true")
      if (reviewed > 0) {
        await expect(chartDisplay.locator('[data-part="tag-line"]').first()).toBeAttached()
        await expect(chartDisplay.locator('[data-part="tag-chart-frames"] span').last()).toHaveText(String(reviewed))
      }
      const status = reviewed > 0
        ? `Legacy reviewed tags · frames 1–${reviewed}. New taxonomy pending.`
        : "Tag analysis pending · no reviewed detections for this frame."
      await expect(analysis.getByRole("status")).toHaveText(status)
      for (const scope of ["All frames", "All models"]) {
        await chartDisplay.getByRole("tab", { name: scope }).click()
        await expect(chartDisplay.getByRole("status")).toHaveText("Available after tag review is complete.")
        await expect(chartDisplay.locator('[data-part="tag-category"]')).toHaveCount(0)
      }
      await key(page, "Bbox").click()
      await expect(analysis).toBeVisible()
      await expect(page.getByRole("tablist", { name: "Measures" })).toBeVisible()
      return
    }
    await expect(chartDisplay).toBeVisible()
    expect((await chartDisplay.boundingBox())!.y + (await chartDisplay.boundingBox())!.height).toBeLessThan((await figuresDisplay.boundingBox())!.y)
    await expect(chartDisplay.getByRole("tab", { name: "Current frame" })).toHaveAttribute("aria-selected", "true")
    await expect(chartDisplay.locator('[data-part="tag-line"]').first()).toBeAttached()
    await expect(chartDisplay.locator('[data-part="tag-categories"]')).toHaveCount(0)
    await chartDisplay.getByRole("tab", { name: "All frames" }).click()
    await expect(chartDisplay.locator('[data-part="tag-line"]')).toHaveCount(0)
    await expect(chartDisplay.locator('[data-kit="scroll-area-viewport"]')).toHaveCount(1)
    await expect(figuresDisplay.locator('[data-kit="scroll-area-viewport"]')).toHaveCount(1)
    const first = chartDisplay.locator('[data-part="tag-category"]').first()
    const all = await figuresDisplay.locator('[data-part="readout"]').count()
    await first.click()
    await expect(first).toHaveAttribute("aria-pressed", "true")
    expect(await figuresDisplay.locator('[data-part="readout"]').count()).toBeLessThan(all)
    await first.click()
    await expect(first).toHaveAttribute("aria-pressed", "false")
    await expect(figuresDisplay.locator('[data-part="readout"]')).toHaveCount(all)
    await chartDisplay.getByRole("tab", { name: "All models" }).click()
    await expect(chartDisplay.locator('[data-part="tag-model-meter"]').first()).toBeVisible()
    await key(page, "Bbox").click()
    await expect(chartDisplay).toHaveCount(0)
    await expect(analysis.getByLabel("Current frame tag counts")).toBeVisible()
    await expect(page.getByRole("tablist", { name: "Measures" })).toBeVisible()
  })
})

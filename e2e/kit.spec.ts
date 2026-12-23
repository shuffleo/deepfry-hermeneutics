import { expect, expectNoSoundControls, soundsStarted, test } from "./fixtures"
import { expectFrame, panel, showPanel } from "./probes/panel"

test.describe("@kit", () => {
  // The imagesOnly fixture fails this test if a sound starts before the press or plays on past a blip.
  test("a press on a kit key makes the kit's short sound, and nothing sounds before it: no mute key and no meter", async ({ page, open }, info) => {
    await open()
    await expect(page.locator("[data-layout]")).toBeVisible()
    await expectNoSoundControls(page)
    expect(await soundsStarted(page), "sounds before any press").toEqual([])
    const next = page.getByRole("button", { name: "Next page" })
    await (info.project.use.hasTouch ? next.tap() : next.click())
    await expectFrame(page, 2)
    await expect.poll(async () => (await soundsStarted(page)).length, { message: "sounds after the press" }).toBeGreaterThan(0)
  })

  test("LK9: a light scheme, with theme-color and the page behind it in the panel's color", async ({ page, open }) => {
    await open()
    await expect(page.locator("[data-layout]")).toBeVisible()
    const chrome = await page.evaluate(() => ({
      scheme: getComputedStyle(document.documentElement).colorScheme,
      themeColor: document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content ?? null,
      page: getComputedStyle(document.documentElement).backgroundColor,
      panel: getComputedStyle(document.querySelector('[data-part="editor"]')!).backgroundColor,
    }))
    expect(chrome.scheme).toBe("light")
    expect(chrome.themeColor).toBe(chrome.panel)
    expect(chrome.page).toBe(chrome.panel)
  })

  test("LK10: no tap highlight on any control, and text never inflates", async ({ page, open, browserName }) => {
    test.skip(browserName === "firefox", "Firefox has neither property")
    await open()
    await expect(page.locator("[data-layout]")).toBeVisible()
    const found = await page.evaluate(() => ({
      textSizeAdjust: ["-webkit-text-size-adjust", "text-size-adjust"]
        .filter((p) => CSS.supports(p, "100%"))
        .map((p) => getComputedStyle(document.documentElement).getPropertyValue(p)),
      highlights: [...document.querySelectorAll('[data-part="editor"] :is(button, [role="tab"], input)')].map((el) => ({
        control: el.getAttribute("aria-label") ?? el.textContent?.trim(),
        color: getComputedStyle(el).getPropertyValue("-webkit-tap-highlight-color"),
      })),
    }))
    // Desktop WebKit on Linux supports neither spelling; iOS Safari reads the prefixed one.
    for (const value of found.textSizeAdjust) expect(value).toBe("100%")
    expect(found.highlights.length).toBeGreaterThan(3)
    for (const h of found.highlights) expect(h.color, `${h.control}`).toBe("rgba(0, 0, 0, 0)")
  })

  test("LK11: the readouts, the FRAME column, the wheel's numbers and the log's frames use tabular figures", async ({ page, settings }) => {
    await settings({ "panel.notes": true }, { tools: false })
    await showPanel(page)
    const p = panel(page)
    const figures = [
      ["a readout", p.tabPanel.locator('[data-part="readout-value"]')],
      ["the wheel's numbers", page.locator('[data-kit="page-wheel-number"]')],
    ] as const
    for (const [what, figure] of figures) await expect(figure.first(), what).toHaveCSS("font-variant-numeric", "tabular-nums")
    await p.tab("Logs").click()
    await expect(p.logRow(1).locator('[data-part="row-frame"]'), "the log's frames").toHaveCSS("font-variant-numeric", "tabular-nums")
    await showPanel(page, "Notes")
    await expect(p.findings.locator('[data-part="row-frame"]').first()).toHaveCSS("font-variant-numeric", "tabular-nums")
  })

  test("no stylesheet rule transitions all properties", async ({ page, open }) => {
    await open()
    await expect(page.locator("[data-layout]")).toBeVisible()
    const offenders = await page.evaluate(() => {
      const found: string[] = []
      const walk = (rules: CSSRuleList) => {
        for (const rule of rules) {
          if (rule instanceof CSSStyleRule) {
            const property = rule.style.getPropertyValue("transition-property")
            if (property.split(",").some((p) => p.trim() === "all")) found.push(rule.selectorText)
          }
          if ("cssRules" in rule) walk((rule as CSSGroupingRule).cssRules)
        }
      }
      for (const sheet of document.styleSheets) walk(sheet.cssRules)
      return found
    })
    expect(offenders).toEqual([])
  })
})

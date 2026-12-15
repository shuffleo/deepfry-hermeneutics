import { frameNumber, startOf } from "../src/model/timeline"
import { expect, expectNoSoundControls, soundsStarted, test } from "./fixtures"
import { timelineOf } from "./probes/timeline"

test.describe("@kit", () => {
  // The imagesOnly fixture fails this test if a sound starts before the press or plays on past a blip.
  test("a press on a kit key makes the kit's short sound, and nothing sounds before it: no mute key and no meter", async ({ page, open }, info) => {
    await open()
    await expect(page.locator("[data-layout]")).toBeVisible()
    await expectNoSoundControls(page)
    expect(await soundsStarted(page), "sounds before any press").toEqual([])
    const next = page.getByRole("button", { name: "Next frame" })
    await (info.project.use.hasTouch ? next.tap() : next.click())
    const { tl } = await timelineOf(page)
    await expect(page.locator('[data-part="lcd"] [data-kit="lcd-lit"]')).toHaveText(frameNumber(tl, startOf(tl, 2)))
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

  test("LK11: the LCD and the timecode use tabular figures", async ({ page, open }) => {
    await open()
    for (const part of ["lcd", "timecode"]) {
      await expect(page.locator(`[data-part="${part}"]`)).toHaveCSS("font-variant-numeric", "tabular-nums")
    }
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

import type { Page } from "@playwright/test"
import { screenTabs } from "../src/model/metrics"
import type { Timeline } from "../src/model/timeline"
import { round, type MetricSpec, type ViewManifest } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { deviceOf, openCard, panel, press, showPanel, tabTo, WEBKIT_DUPLICATE } from "./probes/panel"
import { SETTLE_MS, settledOn } from "./probes/timeline"

const FRAMES = [1, 13, 32, 50]
const TABS = { color: "Color", decay: "Decay" } as const

// PN4: three readouts per tab, in Figma's on-screen order, which metrics.json keeps as G_Order.
const readoutsOn = (manifest: ViewManifest, tab: keyof typeof TABS) =>
  manifest.metrics.filter((m) => m.G_Tab === tab).toSorted((a, b) => a.G_Order - b.G_Order).slice(0, 3)

// The stored value rounded half up to G_Digits on the decimal as written; a "%" measure is stored 0..1 and reads as a
// percentage.
function shown(spec: MetricSpec, value: number) {
  const d = spec.G_Digits
  const n = spec.G_Unit === "%" ? Number(`${value}e2`) : value
  const text = (Math.round(Number(`${n}e${d}`)) / 10 ** d || 0).toFixed(d)
  return spec.G_Unit === "%" ? `${text}%` : text
}

const valuesOf = (manifest: ViewManifest, id: string) => manifest.measures.find((m) => m.G_Id === id)!.G_Values

async function goTo(page: Page, tl: Timeline, r: number, browserName: string) {
  await engine(page).send({ type: "TAP", to: round(r) })
  await settledOn(page, tl, r, SETTLE_MS[browserName === "webkit" ? "webkit" : "default"])
}

test.describe("@metrics", () => {
  test("all tabs keep the taller screen height and lined tabs put the extra space above the chart", async ({ page, open }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    await open()
    await showPanel(page)
    const p = panel(page)
    await press(p.tab("Logs"), info)
    const height = (await p.screenDisplay.boundingBox())!.height
    for (const tab of ["Counts", "Color", "Decay", "Contrast"] as const) {
      await press(p.tab(tab), info)
      expect((await p.screenDisplay.boundingBox())!.height, `${tab} keeps the Logs display height`).toBeCloseTo(height, 0)
      const chart = p.tabPanel.locator('[data-part="chart"]')
      if (await chart.count()) {
        const [graph, numbers, pane] = await Promise.all([
          chart.boundingBox(),
          p.tabPanel.locator('[data-part="readouts"]').boundingBox(),
          p.tabPanel.boundingBox(),
        ])
        expect(graph!.y - numbers!.y - numbers!.height).toBeGreaterThan(8)
        expect(graph!.y + graph!.height).toBeCloseTo(pane!.y + pane!.height, 0)
      }
    }
  })

  test("the screen height stays fixed with large, wrapping metric names", async ({ page, settings }, info) => {
    test.skip(deviceOf(info) !== "desktop-chromium", "wrapping readouts above an inline chart")
    await settings({ "look.typeScale": 1.5, "panel.names": "narrative", "chart.h": 48 }, { tools: false })
    await showPanel(page)
    const p = panel(page)
    await press(p.tab("Logs"), info)
    const height = (await p.screenDisplay.boundingBox())!.height
    for (const tab of ["Counts", "Color", "Decay", "Contrast"] as const) {
      await press(p.tab(tab), info)
      expect((await p.screenDisplay.boundingBox())!.height, `${tab} keeps the Logs display height`).toBeCloseTo(height, 0)
    }
  })

  test("metric card title, body and references share the same left and right insets", async ({ page, open }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    await page.emulateMedia({ reducedMotion: "reduce" })
    await open()
    await showPanel(page)
    const name = panel(page).tabPanel.locator('[data-kit="readout-name"]').first()
    if (info.project.use.hasTouch) await name.tap()
    else await name.hover()
    const card = openCard(page).locator("[data-metric-card]")
    await expect(card).toBeVisible()
    const insets = await card.evaluate((el) => {
      const outer = el.getBoundingClientRect()
      return [...el.children].map((child) => {
        const inner = child.getBoundingClientRect()
        return [inner.left - outer.left, outer.right - inner.right]
      })
    })
    expect(insets).toEqual(Array.from({ length: 7 }, () => [16, 16]))
  })

  test("each readout shows measures.json's value for the frame at frames 1, 13, 32 and 50", async ({ page, open, browserName }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    await open()
    await engine(page).ready()
    await showPanel(page)
    const p = panel(page)
    for (const r of FRAMES) {
      await goTo(page, tl, r, browserName)
      for (const [tab, label] of Object.entries(TABS) as [keyof typeof TABS, string][]) {
        await press(p.tab(label as "Color" | "Decay"), info)
        const specs = readoutsOn(manifest, tab)
        await expect(p.tabPanel.locator('[data-part="readout"]')).toHaveCount(3)
        expect(await p.tabPanel.locator('[data-part="readout"]').evaluateAll((els) => els.map((el) => el.getAttribute("data-metric")))).toEqual(specs.map((s) => s.G_Id))
        for (const spec of specs) {
          const readout = p.readout(spec.G_Id)
          await expect(readout.locator('[data-kit="readout-name"]'), `R${r} ${spec.G_Id}`).toHaveText(spec.G_Name)
          await expect(readout.locator('[data-part="readout-value"]'), `R${r} ${spec.G_Id}`).toHaveText(shown(spec, valuesOf(manifest, spec.G_Id)[r - 1]!))
        }
      }
    }
  })

  // Decision 4: Similarity is stored as SSIM to frame 01; "inverse" shows 1 - SSIM.
  test("metrics.similarity on inverse shows 1 − SSIM for Similarity", async ({ page, settings, browserName }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const spec = manifest.metrics.find((m) => m.G_Id === "similarity")!
    await settings({ "metrics.similarity": "inverse" }, { tools: false })
    await engine(page).ready()
    await showPanel(page)
    const p = panel(page)
    await goTo(page, tl, 32, browserName)
    await press(p.tab("Decay"), info)
    await expect(p.readout("similarity").locator('[data-part="readout-value"]')).toHaveText(shown(spec, 1 - valuesOf(manifest, "similarity")[31]!))
  })

  // PN5: hover or focus on a fine pointer, a tap on touch. Leo: the formula is math in the card's own print, never its
  // source, and Higher and Lower open their lines in bold, once.
  test("each readout's name opens its hover card with its title, what it measures, its formula as math, higher, lower and the source", async ({ page, open, browserName }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    // Every readout's card opens and closes, and software WebKit on CI takes one to two seconds a tap.
    if (browserName === "webkit") test.setTimeout(120_000)
    const manifest = await manifestOf(page, VIEW)
    const touch = !!info.project.use.hasTouch
    await open()
    await engine(page).ready()
    await showPanel(page)
    const p = panel(page)
    for (const [tab, label] of Object.entries(TABS) as [keyof typeof TABS, "Color" | "Decay"][]) {
      await press(p.tab(label), info)
      for (const spec of readoutsOn(manifest, tab)) {
        const name = p.readout(spec.G_Id).locator('[data-kit="readout-name"]')
        const side = (word: string, text: string) => (text.startsWith(word) ? text : `${word}: ${text}`)
        const texts = [spec.G_Name, spec.G_What, side("Higher", spec.G_High), side("Lower", spec.G_Low), spec.G_Cite]
        const ways: [string, () => Promise<unknown>, () => Promise<unknown>][] = touch
          ? [["tap", () => name.tap(), () => name.tap()]]
          : [
              ["hover", () => name.hover(), () => page.mouse.move(0, 0)],
              ["focus", () => tabTo(page, name), () => page.keyboard.press("Escape")],
            ]
        for (const [how, show, hide] of ways) {
          await show()
          const card = openCard(page)
          await expect(card, `${spec.G_Id} by ${how}`).toHaveCount(1)
          for (const text of texts) await expect(card, `${spec.G_Id} by ${how}`).toContainText(text)
          await expect(card.locator('[data-part="card-equation"] math[display="block"]'), `${spec.G_Id}: one display equation`).toHaveCount(1)
          await expect(card.locator('[data-part="card-equation"]').getByRole("math"), `${spec.G_Id}: read as math by assistive tech`).toHaveCount(1)
          for (const word of ["Higher", "Lower"]) await expect(card.locator("b", { hasText: new RegExp(`^${word}$`) }), `${spec.G_Id}: ${word} in bold`).toHaveCount(1)
          const shown = await card.evaluate((c) => {
            const math = c.querySelector('[data-part="card-equation"] math')!
            const line = c.querySelector("p")!
            return { text: c.textContent!, mathFace: getComputedStyle(math).fontFamily, lineFace: getComputedStyle(line).fontFamily }
          })
          expect(shown.text, `${spec.G_Id}: no source`).not.toContain(spec.G_Formula)
          expect(shown.text, `${spec.G_Id}: no TeX`).not.toMatch(/\\[a-zA-Z]+|\$/)
          expect(shown.text, `${spec.G_Id}: Higher and Lower once each`).not.toMatch(/\b(Higher|Lower):?\s+\1\b/)
          expect(shown.mathFace, `${spec.G_Id}: the math prints in the card's face`).toBe(shown.lineFace)
          await hide()
          await expect(card, `${spec.G_Id} closes after ${how}`).toHaveCount(0)
        }
      }
    }
  })

  // PN7, L11: wherever the chart shows, on split or as the sheet's mini chart, one line per readout in its color, the
  // playhead line at the frame, and on DECAY a tick at each frame whose step SSIM falls under chart.ruptureBelow.
  test("the chart draws one line per readout in its color, the playhead line at the frame's x, and DECAY's rupture ticks", async ({ page, open, browserName }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    await open()
    await engine(page).ready()
    const sheet = (await page.locator("[data-layout]").getAttribute("data-layout")) === "sheet"
    test.skip(sheet && !DEFAULTS["panel.phoneChart"], "the sheet has no chart while panel.phoneChart is off (L11)")
    await showPanel(page)
    const p = panel(page)
    const total = manifest.frames.length
    const expectLines = async (specs: MetricSpec[], message?: string) => {
      const lines = p.chart.locator("path")
      await expect(lines, message).toHaveCount(specs.length)
      expect(await lines.evaluateAll((els) => els.map((el) => [el.getAttribute("data-metric"), el.getAttribute("stroke")])), message).toEqual(specs.map((s) => [s.G_Id, s.G_Color]))
    }
    for (const [tab, label] of Object.entries(TABS) as [keyof typeof TABS, "Color" | "Decay"][]) {
      await press(p.tab(label), info)
      await expectLines(readoutsOn(manifest, tab))
      const ticks = await p.chart.locator('[data-part="rupture"]').evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-round"))))
      if (tab === "decay") {
        const step = valuesOf(manifest, "stepSsim")
        expect(ticks).toEqual(step.flatMap((v, i) => (v < DEFAULTS["chart.ruptureBelow"] ? [i + 1] : [])))
      } else expect(ticks).toEqual([])
    }
    // The mini chart sits beside the screen, so a tab without lines leaves the last tab's lines in it.
    if (sheet && screenTabs(DEFAULTS["panel.third"]).includes("logs")) {
      await press(p.tab("Logs"), info)
      await expectLines(readoutsOn(manifest, "decay"), "LOGS keeps DECAY's lines in the mini chart")
      await press(p.tab("Decay"), info)
    }

    for (const r of [13, 32]) {
      await goTo(page, tl, r, browserName)
      const chart = (await p.chart.boundingBox())!
      const want = chart.x + ((r - 1) / (total - 1)) * chart.width
      await expect
        .poll(async () => {
          const line = (await p.chart.locator('[data-part="chart-playhead"]').boundingBox())!
          return Math.abs(line.x + line.width / 2 - want)
        }, { message: `the playhead line at R${r}` })
        .toBeLessThanOrEqual(2)
    }
  })
})

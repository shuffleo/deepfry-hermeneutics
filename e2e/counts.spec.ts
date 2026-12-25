import type { Locator, Page } from "@playwright/test"
import { round, type ViewManifest } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { deviceOf, key, panel, press, showPanel, WEBKIT_DUPLICATE } from "./probes/panel"
import { SETTLE_MS, settledOn } from "./probes/timeline"

const countLabel = (label: ViewManifest["statLabels"][number]) => label.L_Src !== "ram" && label.L_Id !== "chinese-chars"

function expectedCounts(manifest: ViewManifest, frame: number, floor: number) {
  const detections = manifest.stats.filter(
    (s) =>
      s.S_At.round === frame &&
      (s.S_Src === "hand" || (s.S_Src === "review" && floor <= manifest.run!.D_BoxThr) || (s.S_Src === "gdino" && s.S_Conf! >= floor)),
  )
  return manifest.statLabels
    .filter(countLabel)
    .map((l) => [l.L_Id, detections.filter((s) => s.S_Label === l.L_Id).length] as const)
    .toSorted((a, b) => b[1] - a[1])
}

async function goTo(page: Page, manifest: ViewManifest, frame: number, browserName: string) {
  await engine(page).send({ type: "TAP", to: round(frame) })
  await settledOn(page, timelineFor(manifest), frame, SETTLE_MS[browserName === "webkit" ? "webkit" : "default"])
}

function countsIn(tabPanel: Locator) {
  return tabPanel.locator('[data-part="readout"]').evaluateAll((els) =>
    els.map((el) => [el.getAttribute("data-label"), Number(el.querySelector("dd")!.textContent)] as const),
  )
}

test.describe("@counts", () => {
  test.use({ bboxEnabled: true })
  test.beforeEach(({}, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
  })

  test("ranks labels by the reached frame, including zero counts and stable ties", async ({ page, open, browserName }) => {
    const manifest = await manifestOf(page, VIEW)
    const ranking = (frame: number) => expectedCounts(manifest, frame, DEFAULTS["bbox.minConf"])
    const first = ranking(1)
    const reviewed = manifest.view.V_ReviewedRounds ?? manifest.view.V_Rounds
    const second = manifest.frames.find((f) => f.F_Round <= reviewed && ranking(f.F_Round)[0]![0] !== first[0]![0])?.F_Round
    expect(second, "a frame with a different leader").toBeDefined()
    await open()
    await engine(page).ready()
    await showPanel(page, "Tags")
    const figures = page.locator('[data-part="tag-figures-scroll"]:visible')
    await expect.poll(() => countsIn(figures)).toEqual(first)
    await goTo(page, manifest, second!, browserName)
    await expect.poll(() => countsIn(figures)).toEqual(ranking(second!))
    await goTo(page, manifest, 1, browserName)
    await expect.poll(() => countsIn(figures)).toEqual(first)
  })

  test("prints Chinese above its English footnote and leaves 8 px under the number", async ({ page, open }) => {
    await open()
    await showPanel(page, "Tags")
    const figures = page.locator('[data-part="tag-figures-scroll"]:visible')
    const sheet = await page.locator('[data-layout="sheet"]').count() > 0
    for (const [id, chinese, name] of [
      ["neon-sign", "霓虹燈招牌", "neon sign"],
      ["delivery-worker", "外賣員", "Delivery rider"],
      ["lion-dance", "舞獅", "Lion dance"],
    ]) {
      const label = figures.locator(`[data-label="${id}"]`)
      const han = label.locator('[data-part="label-hant"][lang="zh-Hant-HK"]')
      const english = label.locator('[data-part="label-name"][lang="en"]')
      await expect(han).toHaveText(chinese)
      await expect(english).toHaveText(name)
      await expect(han).toHaveCSS("font-size", sheet ? "14px" : "12px")
      await expect(english).toHaveCSS("font-size", sheet ? "9px" : "7px")
      const [top, bottom] = [(await han.boundingBox())!, (await english.boundingBox())!]
      expect(bottom.y).toBeGreaterThanOrEqual(top.y + top.height)
      await expect(label.locator("dd")).toHaveCSS("padding-bottom", "8px")
    }
    await expect(figures.locator('[data-label="chinese-chars"]')).toHaveCount(0)
    const names = figures.locator("dt")
    expect(await names.evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent))).toEqual([])
    const viewport = figures.locator('[data-kit="scroll-area-viewport"]')
    await viewport.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
    const [last, view] = [(await names.last().boundingBox())!, (await viewport.boundingBox())!]
    expect(last.y + last.height, "the last label scrolls into the screen").toBeLessThanOrEqual(view.y + view.height + 0.5)
  })

  for (const over of [false, true]) {
    test(`agrees with stage boxes with the confidence floor ${over ? "above" : "at"} the run threshold`, async ({ page, settings, browserName }, info) => {
      const manifest = await manifestOf(page, VIEW)
      const threshold = manifest.run!.D_BoxThr
      const raised = Math.round((threshold + 0.01) * 100) / 100
      const floor = over ? raised : threshold
      const labels = new Set(manifest.statLabels.filter(countLabel).map((l) => l.L_Id))
      const reviewed = manifest.stats.find((s) => labels.has(s.S_Label) && s.S_Src === "review" && s.S_FromConf! > raised && s.S_Box)
      expect(reviewed, "a reviewed box whose original score would pass the raised floor").toBeDefined()
      const frame = reviewed!.S_At.round
      await settings({ "bbox.minConf": floor, "bbox.show": "labels" }, { tools: false })
      await engine(page).ready()
      if (frame !== 1) await goTo(page, manifest, frame, browserName)
      await press(key(page, "Bbox"), info)
      const p = panel(page)
      const boxes = p.boxes.locator('[data-part="box"]')
      const want = expectedCounts(manifest, frame, floor)
      await expect(boxes).toHaveCount(want.reduce((sum, [, n]) => sum + n, 0))
      const drawn = await boxes.evaluateAll((els) => els.map((el) => el.getAttribute("data-label")))
      await showPanel(page, "Tags")
      await expect.poll(() => countsIn(page.locator('[data-part="tag-figures-scroll"]'))).toEqual(want)
      expect(want.map(([id]) => drawn.filter((label) => label === id).length)).toEqual(want.map(([, n]) => n))
    })
  }
})

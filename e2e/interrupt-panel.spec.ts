import type { Locator, Page } from "@playwright/test"
import { findingOrder } from "../src/model/notes"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { deviceOf, isPhone, key, openCard, panel, sheetSettled, shownHeight } from "./probes/panel"
import { settledOn } from "./probes/timeline"

const PHONE = { width: 393, height: 852 }
const UP = DEFAULTS["delight.vaulUp"] / 100
// ui-sdk's HoverCard defaults, which the kit's card keeps: it opens after the pointer rests 600 ms and closes 300 ms
// after the pointer leaves.
const CARD_DELAY = 600
const CARD_CLOSE_DELAY = 300

async function drag(page: Page, from: Locator, dy: number, steps = 12) {
  const box = (await from.boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) await page.mouse.move(x, y + (dy * i) / steps)
  await page.mouse.up()
}

// The highlight's visible left edge: its own box less the clip-path inset GSAP tweens.
const clipLeft = (el: Locator) =>
  el.evaluate((node) => {
    const inner = /inset\(([^)]*)\)/.exec(getComputedStyle(node).clipPath)![1]!.split(" round")[0]!
    const [top = 0, right = top, , left = right] = inner.trim().split(/\s+/).map(parseFloat)
    return node.getBoundingClientRect().left + left
  })

// AX5 cases for the sheet, the tabs, the hover cards and the toggles. Chromium and Firefox only: software WebKit
// draws about one frame a second on CI, so "halfway through" is not a moment it can hit.
test.describe("@interrupt", () => {
  test.skip(({ browserName }) => browserName === "webkit", "software WebKit draws about one frame a second, too slow to interrupt mid-motion")

  test("the sheet lowers on Esc halfway up, rises again halfway down, and takes a finding tap mid-drag", async ({ page, open }, info) => {
    test.skip(deviceOf(info) !== "desktop-chromium", "one Chromium run at a phone's size covers the sheet's own motion")
    const p = panel(page)
    await page.setViewportSize(PHONE)
    await open()
    await engine(page).ready()

    await p.raise.click()
    await page.keyboard.press("Escape")
    await expect(p.sheet, "Esc halfway up lowers it").toHaveAttribute("data-snap", "peek")
    await expect(p.raise, "and focus stays on the key that raised it").toBeFocused()
    await sheetSettled(page)
    expect(await shownHeight(p.sheet)).toBeCloseTo(DEFAULTS["delight.vaulPeek"], 0)

    await p.raise.click()
    await page.waitForTimeout(150)
    await page.keyboard.press("Escape")
    await page.waitForTimeout(150)
    await p.raise.click()
    await sheetSettled(page)
    expect(await shownHeight(p.sheet), "raised halfway down, it lands up").toBeCloseTo(PHONE.height * UP, -1)

    const manifest = await manifestOf(page, VIEW)
    const target = findingOrder(manifest.notes)[3]!
    await drag(page, p.sheet.locator('[data-part="panel-header"]'), 0.04 * PHONE.height, 12)
    await p.finding(target.N_Id).click()
    await settledOn(page, timelineFor(manifest), target.N_At.round, 5_000)
    await sheetSettled(page)
    expect(await shownHeight(p.sheet), "a short drag springs back up").toBeCloseTo(PHONE.height * UP, -1)
  })

  // Leo: the key moves the one sheet, and the stage with it, a little further each frame: no jump, no second sheet
  // sliding in, and no frame where either turns back.
  test("the sheet and the stage move frame by frame on the key, with no jump", async ({ page, open }, info) => {
    test.skip(deviceOf(info) !== "desktop-chromium", "one Chromium run at a phone's size covers the sheet's own motion")
    const p = panel(page)
    await page.setViewportSize(PHONE)
    await open()
    await engine(page).ready()
    for (const [key, what] of [
      [p.raise, "rising"],
      [p.close, "lowering"],
    ] as const) {
      const frames = page.evaluate(
        () =>
          new Promise<[number, number, number][]>((done) => {
            const rows: [number, number, number][] = []
            const t0 = performance.now()
            const tick = () => {
              const sheet = document.querySelector('[data-part="panel-sheet"]')!.getBoundingClientRect().top
              const stage = document.querySelector('[data-region="stage"]')!.getBoundingClientRect().height
              rows.push([sheet, stage, document.querySelectorAll('[data-part="panel-sheet"], [data-part="sheet-peek"], [data-vaul-drawer]').length])
              if (performance.now() - t0 < 1500) requestAnimationFrame(tick)
              else done(rows)
            }
            requestAnimationFrame(tick)
          }),
      )
      await key.click()
      const rows = await frames
      expect(new Set(rows.map(([, , n]) => n)), `${what}: one sheet throughout`).toEqual(new Set([1]))
      for (const [i, label] of [
        [0, "the sheet's top"],
        [1, "the stage's height"],
      ] as const) {
        const values = rows.map((r) => r[i])
        const steps = values.slice(1).map((v, j) => v - values[j]!)
        const travel = values.at(-1)! - values[0]!
        expect(Math.abs(travel), `${what}: ${label} moves`).toBeGreaterThan(20)
        expect(steps.filter((s) => s * travel < -0.5), `${what}: ${label} never turns back`).toEqual([])
        expect(Math.max(...steps.map(Math.abs)) / Math.abs(travel), `${what}: ${label}'s largest step in one frame`).toBeLessThan(0.5)
      }
    }
  })

  test("five tab presses in a second end on the last tab, highlight and all", async ({ page, settings }, info) => {
    await settings({ "delight.tabHighlight": true }, { tools: false })
    const p = panel(page)
    if (isPhone(info)) await p.raise.click()
    await expect(p.tab("Color")).toBeVisible()
    for (const tab of ["Decay", "Color", "Decay", "Color", "Decay"] as const) {
      await p.tab(tab).click()
      await page.waitForTimeout(200)
    }
    await expect(p.tab("Decay")).toHaveAttribute("aria-selected", "true")
    const want = await p.tab("Decay").evaluate((node) => node.getBoundingClientRect().left)
    await expect.poll(async () => Math.abs((await clipLeft(page.locator('[data-part="tab-highlight"]'))) - want)).toBeLessThanOrEqual(1)
  })

  test.describe("hover cards", () => {
    test.skip(({ hasTouch }) => hasTouch, "nothing hovers on a touch screen")

    const names = async (page: Page) => {
      const manifest = await manifestOf(page, VIEW)
      const [a, b] = manifest.metrics.filter((m) => m.G_Tab === "color").toSorted((x, y) => x.G_Order - y.G_Order)
      const p = panel(page)
      const name = (id: string) => p.readout(id).locator('[data-kit="readout-name"]')
      return { a: a!, b: b!, nameA: name(a!.G_Id), nameB: name(b!.G_Id) }
    }
    const cardTitled = (page: Page, title: string) => openCard(page).locator("strong", { hasText: title })

    test("a name the pointer leaves before the delay never opens its card", async ({ page, open }) => {
      await open()
      const { nameA } = await names(page)
      await nameA.hover()
      await page.waitForTimeout(CARD_DELAY / 3)
      await page.mouse.move(0, 0)
      await page.waitForTimeout(CARD_DELAY * 2)
      await expect(openCard(page)).toHaveCount(0)
    })

    test("back on the name within the close delay, the card stays open", async ({ page, open }) => {
      await open()
      const { a, nameA } = await names(page)
      await nameA.hover()
      await expect(cardTitled(page, a.G_Name)).toBeVisible()
      await page.mouse.move(0, 0)
      await page.waitForTimeout(CARD_CLOSE_DELAY / 3)
      await nameA.hover()
      await page.waitForTimeout(CARD_CLOSE_DELAY * 2)
      await expect(openCard(page)).toHaveCount(1)
      await expect(cardTitled(page, a.G_Name)).toBeVisible()
    })

    test("from one name to the next, only the last one's card stays", async ({ page, open }) => {
      await open()
      const { a, b, nameA, nameB } = await names(page)
      await nameA.hover()
      await expect(cardTitled(page, a.G_Name)).toBeVisible()
      await nameB.hover()
      await expect(cardTitled(page, b.G_Name)).toBeVisible()
      await expect(openCard(page)).toHaveCount(1)
      await page.mouse.move(0, 0)
      await expect(openCard(page)).toHaveCount(0)
    })
  })

  // DV2, DV4: the chevron and the side pane slide on every press, from wherever they are. The key crosses the pane's
  // width in 420 ms, so a pointer press mid-slide lifts off the key and makes no click; the five presses come from the
  // keyboard on the focused key, and the last press, once it rests, from the pointer.
  test("the dev key pressed five times in a second ends with the pane in, the key on its edge, and once more ends out", async ({ page, open }) => {
    await open({ devmode: "true" })
    const key = page.getByRole("button", { name: "Developer mode" }).and(page.locator("[aria-pressed]"))
    const pane = page.locator('aside[data-dev="pane"]')
    const viewport = page.viewportSize()!
    await key.focus()
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("Enter")
      await page.waitForTimeout(150)
    }
    await expect(key).toHaveAttribute("aria-pressed", "true")
    await expect(pane).toBeVisible()
    const right = (box: { x: number; width: number }) => Math.round(box.x + box.width)
    await expect.poll(async () => right((await pane.boundingBox())!), "the pane rests on the right edge").toBe(viewport.width)
    const gap = async () => Math.round((await pane.boundingBox())!.x) - right((await key.boundingBox())!)
    await expect.poll(gap, "the key rides the pane's edge").toBeLessThanOrEqual(16)
    expect(await gap()).toBeGreaterThanOrEqual(0)
    await key.click()
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await expect(pane).toBeHidden()
    await expect.poll(async () => viewport.width - right((await key.boundingBox())!), "the key back at the right edge").toBeLessThanOrEqual(16)
  })

  test("BBOX pressed five times fast ends pressed, with its boxes up", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const bbox = key(page, "Bbox")
    for (let i = 0; i < 5; i++) await bbox.click({ delay: 0 })
    await expect(bbox).toHaveAttribute("aria-pressed", "true")
    await expect(panel(page).boxes).toBeVisible()
  })

  test("BBOX turned off while a finding's seek runs stays off once it lands", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const manifest = await manifestOf(page, VIEW)
    const target = findingOrder(manifest.notes).at(-1)!
    const bbox = key(page, "Bbox")
    await bbox.click()
    await expect(panel(page).boxes).toBeVisible()
    await panel(page).finding(target.N_Id).click()
    await bbox.click()
    await settledOn(page, timelineFor(manifest), target.N_At.round, 5_000)
    await expect(bbox).toHaveAttribute("aria-pressed", "false")
    await expect(panel(page).boxes).toBeHidden()
  })
})

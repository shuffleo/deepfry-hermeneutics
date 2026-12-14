import type { Locator, Page } from "@playwright/test"
import { findingOrder } from "../src/model/notes"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { deviceOf, isPhone, panel, type TabName } from "./probes/panel"
import { PERF_PROJECTS, recordDroppedFrames, throttle } from "./probes/perf"
import { SETTLE_MS, settledOn } from "./probes/timeline"

// A desktop window short enough that the findings list scrolls in the panel card.
const SHORT = { width: 1024, height: 540 }
const UP = DEFAULTS["delight.vaulUp"] / 100
const PEEK = DEFAULTS["delight.vaulPeek"]

const waitFor = (browserName: string) => SETTLE_MS[browserName === "webkit" ? "webkit" : "default"]

// How much of an element shows above the bottom of the window.
const shownHeight = (el: Locator) => el.evaluate((node) => Math.round(window.innerHeight - node.getBoundingClientRect().top))

async function drag(page: Page, from: Locator, dy: number, steps = 12) {
  const box = (await from.boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) await page.mouse.move(x, y + (dy * i) / steps)
  await page.mouse.up()
}

function vaulRequests(page: Page) {
  const urls: string[] = []
  page.on("request", (r) => {
    if (/\/VaulSheet[-.][\w-]*\.[jt]sx?(\?|$)/.test(r.url())) urls.push(r.url())
  })
  return urls
}

// The highlight's visible box: its own box less the clip-path inset GSAP tweens.
const clipBox = (el: Locator) =>
  el.evaluate((node) => {
    const r = node.getBoundingClientRect()
    const inner = /inset\(([^)]*)\)/.exec(getComputedStyle(node).clipPath)![1]!.split(" round")[0]!
    const [top = 0, right = top, bottom = top, left = right] = inner.trim().split(/\s+/).map(parseFloat)
    return { left: r.left + left, right: r.right - right, top: r.top + top, bottom: r.bottom - bottom }
  })

const capBox = (tab: Locator) =>
  tab.evaluate((node) => {
    const r = node.getBoundingClientRect()
    return { left: r.left, right: r.right }
  })

test.describe("@delight", () => {
  // DL3, L9: the peek rises to vaulUp on a tap, the stage stays live above it, and a drag down lowers it.
  test("the Vaul sheet rises from its peek, keeps the stage live, scrolls inside and lowers on a drag down", async ({ page, open, browserName }, info) => {
    test.skip(!isPhone(info), "the iPhone covers the sheet arrangement under a finger")
    const timeout = waitFor(browserName)
    const p = panel(page)
    const requested = vaulRequests(page)
    const H = page.viewportSize()!.height
    await open()
    await engine(page).ready()

    await expect.poll(() => shownHeight(p.peek), { message: "the header peeks at vaulPeek" }).toBeCloseTo(PEEK, 0)
    await p.peek.click()
    await expect.poll(() => shownHeight(p.sheet), { message: "rises to vaulUp", timeout }).toBeCloseTo(H * UP, -1)
    expect(requested.length, "the Vaul chunk loads with delight.vaul on").toBeGreaterThan(0)
    await expect(p.peek).toBeHidden()

    // Not modal: the stage still takes the pointer, and a tapped finding seeks in view.
    const hit = await page.locator('[data-region="stage"] canvas').evaluate((c) => {
      const r = c.getBoundingClientRect()
      return c.closest('[data-region="stage"]')!.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    })
    expect(hit, "the stage's centre is not under the sheet").toBe(true)
    const manifest = await manifestOf(page, VIEW)
    const target = findingOrder(manifest.notes)[2]!
    await p.finding(target.N_Id).click()
    await settledOn(page, timelineFor(manifest), target.N_At.round, timeout)
    await expect(p.finding(target.N_Id)).toHaveAttribute("aria-current", "true")

    // The list scrolls inside the sheet and never moves the page.
    const list = p.sheet.locator('[data-part="finding-scroll"] [data-kit="scroll-area-viewport"]')
    expect(await list.evaluate((el) => getComputedStyle(el).overscrollBehaviorY)).toBe("contain")
    await list.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
    expect(await page.evaluate(() => [document.documentElement.scrollTop, document.body.scrollTop])).toEqual([0, 0])

    await drag(page, p.sheet.locator('[data-part="panel-header"]'), H * 0.4)
    await expect(p.sheet, "lowers on a drag down").toBeHidden({ timeout })
    await expect(p.peek).toBeVisible()

    await drag(page, p.peek, -40, 4)
    await expect.poll(() => shownHeight(p.sheet), { message: "a swipe up on the peek raises it", timeout }).toBeCloseTo(H * UP, -1)
  })

  test("with delight.vaul off the ui-sdk Drawer holds the raised panel and Vaul never loads", async ({ page, settings }, info) => {
    test.skip(!isPhone(info), "the iPhone covers the sheet arrangement under a finger")
    const requested = vaulRequests(page)
    await settings({ "delight.vaul": false }, { tools: false })
    const p = panel(page)
    await p.raise.click()
    const drawer = page.getByRole("dialog", { name: "AI-50 Hermeneutics" })
    await expect(drawer).toBeVisible()
    await expect.poll(() => shownHeight(p.sheet)).toBeCloseTo(page.viewportSize()!.height * UP, -1)
    await expect(drawer.getByRole("tablist", { name: "Measures" })).toBeVisible()
    await expect(drawer.locator('[data-part="finding"]').first()).toBeVisible()
    await drawer.getByRole("button", { name: "Close" }).click()
    await expect(drawer).toBeHidden()
    await expect(p.raise, "focus goes back to the key that raised it").toBeFocused()
    expect(requested).toEqual([])
  })

  // DL4: the blur sits over the list's end while rows remain below, and the last row always scrolls clear.
  for (const blur of [true, false]) {
    test(`the last row clears the blur at the end of each list, delight.blur ${blur ? "on" : "off"}`, async ({ page, settings }, info) => {
      test.skip(isPhone(info), "the lists sit in the panel card on wider layouts")
      test.skip(deviceOf(info) === "desktop-webkit", "the iPad covers the blur on WebKit")
      test.skip(!blur && deviceOf(info) !== "desktop-chromium", "without the blur the list is the kit's own, so one browser covers it")
      const requested = vaulRequests(page)
      await page.setViewportSize(SHORT)
      await settings({ "delight.blur": blur }, { tools: false })
      const p = panel(page)
      await expect(p.card.locator('[data-part="tab-highlight"]'), "DL5 is off by default, so no highlight").toHaveCount(0)
      const lists = [
        { name: "Findings", tab: null, part: "finding-scroll" },
        { name: "Logs", tab: "Logs" as const, part: "logs" },
      ]
      for (const { name, tab, part } of lists) {
        if (tab) await p.tab(tab).click()
        const scroll = p.card.locator(`[data-part="${part}"]`)
        const viewport = scroll.locator('[data-kit="scroll-area-viewport"]')
        const layer = scroll.locator('[data-part="list-blur"]')
        const overflows = await viewport.evaluate((el) => el.scrollHeight > el.clientHeight + 1)
        expect(overflows, `${name} scrolls at ${SHORT.width}×${SHORT.height}`).toBe(true)
        if (blur) await expect(layer, `${name}: the blur shows while rows remain`).toBeVisible()
        else await expect(layer).toHaveCount(0)

        // Rows can still be laying out when the list first scrolls, so it scrolls to the end until the end holds.
        await expect(async () => {
          await viewport.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
          if (blur) await expect(layer, `${name}: the blur hides at the end`).toBeHidden({ timeout: 1_000 })
        }).toPass()
        const last = scroll.locator("ol > li:last-child")
        const [row, view] = [(await last.boundingBox())!, (await viewport.boundingBox())!]
        expect(row.y + row.height, `${name}: the last row ends inside the list`).toBeLessThanOrEqual(view.y + view.height + 1)
      }
      expect(requested, "no Vaul in the split arrangement").toEqual([])
    })
  }

  // DL5: the highlight's clip lands on the chosen tab. The blur test above finds none while it is off.
  test("the tab highlight follows the chosen tab with delight.tabHighlight on", async ({ page, settings, browserName }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit" || deviceOf(info) === "ipad-pro-11", "the iPhone covers the highlight on WebKit")
    await settings({ "delight.tabHighlight": true }, { tools: false })
    const p = panel(page)
    if (isPhone(info)) await p.raise.click()
    const highlight = page.locator('[data-part="tab-highlight"]')
    for (const tab of ["Decay", "Logs", "Color"] as const satisfies TabName[]) {
      await p.tab(tab).click()
      const want = await capBox(p.tab(tab))
      await expect
        .poll(async () => {
          const got = await clipBox(highlight)
          return Math.max(Math.abs(got.left - want.left), Math.abs(got.right - want.right))
        }, { message: `the highlight lands on ${tab}`, timeout: waitFor(browserName) })
        .toBeLessThanOrEqual(1)
    }
  })
})

// DL4's backdrop blur repaints as rows scroll under it, so list scrolling is measured with it on.
test.describe("@perf", () => {
  test("scrolling a list with delight.blur on drops at most 2% of frames", async ({ page, settings }, info) => {
    const project = info.project.name
    test.skip(!PERF_PROJECTS.includes(project) || project === "desktop-webkit", "CDP's scroll gesture is Chromium's")
    test.setTimeout(120_000)
    const cdp = await page.context().newCDPSession(page)
    if (project === "touch-throttled") await throttle(cdp)
    else await page.setViewportSize(SHORT)
    await settings({ "delight.blur": true }, { tools: false })
    await engine(page).ready()
    const p = panel(page)
    if (project === "touch-throttled") {
      await p.raise.click()
      await page.waitForTimeout(1000)
    }
    const viewport = (project === "touch-throttled" ? p.sheet : p.card).locator('[data-part="finding-scroll"] [data-kit="scroll-area-viewport"]')
    const box = (await viewport.boundingBox())!
    const stop = await recordDroppedFrames(page)
    for (const yDistance of [-400, 400, -400, 400]) {
      await cdp.send("Input.synthesizeScrollGesture", { x: box.x + box.width / 2, y: box.y + box.height / 2, yDistance, speed: 600, gestureSourceType: "touch" })
    }
    const result = await stop()
    await info.attach("list scroll", { body: JSON.stringify(result), contentType: "application/json" })
    expect.soft(result.share, "dropped frames while the list scrolls under the blur").toBeLessThanOrEqual(0.02)
  })

  // DL3: the sheet follows the finger down from where it is up and springs closed.
  test("a sheet drag drops at most 2% of frames on touch-throttled", async ({ page, open }, info) => {
    test.skip(info.project.name !== "touch-throttled", "touch-throttled")
    test.setTimeout(120_000)
    await throttle(await page.context().newCDPSession(page))
    await open()
    await engine(page).ready()
    const p = panel(page)
    const H = page.viewportSize()!.height
    await p.raise.click()
    await expect.poll(() => shownHeight(p.sheet), { message: "rises to vaulUp", timeout: 10_000 }).toBeCloseTo(H * UP, -1)
    const stop = await recordDroppedFrames(page)
    await drag(page, p.sheet.locator('[data-part="panel-header"]'), H * 0.4, 30)
    await expect(p.sheet).toBeHidden({ timeout: 10_000 })
    const result = await stop()
    await info.attach("sheet drag", { body: JSON.stringify(result), contentType: "application/json" })
    expect.soft(result.share, "dropped frames while the sheet drags and closes").toBeLessThanOrEqual(0.02)
  })
})

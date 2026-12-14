import type { Locator, Page } from "@playwright/test"
import { findingOrder } from "../src/model/notes"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { deviceOf, isPhone, key, panel, type TabName } from "./probes/panel"
import { PERF_PROJECTS, throttle } from "./probes/perf"
import { SETTLE_MS, settledOn } from "./probes/timeline"

const PHONE = { width: 393, height: 852 }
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

        await viewport.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
        if (blur) await expect(layer, `${name}: the blur hides at the end`).toBeHidden()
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

// AX5 cases for the sheet, the tabs and the BBOX key. Chromium and Firefox only: software WebKit draws about one frame
// a second on CI, so "halfway through" is not a moment it can hit.
test.describe("@interrupt", () => {
  test.skip(({ browserName }) => browserName === "webkit", "software WebKit draws about one frame a second, too slow to interrupt mid-motion")

  test("the Vaul sheet lowers on Esc halfway up, rises again halfway down, and takes a finding tap mid-drag", async ({ page, open }, info) => {
    test.skip(deviceOf(info) !== "desktop-chromium", "one Chromium run at a phone's size covers Vaul's own motion")
    const p = panel(page)
    await page.setViewportSize(PHONE)
    await open()
    await engine(page).ready()

    await p.raise.click()
    await page.keyboard.press("Escape")
    await expect(p.sheet, "Esc halfway up lowers it").toBeHidden()
    await expect(p.raise, "and focus goes back to the key that raised it").toBeFocused()

    await p.raise.click()
    await page.waitForTimeout(150)
    await page.keyboard.press("Escape")
    await page.waitForTimeout(150)
    await p.raise.click()
    await expect.poll(() => shownHeight(p.sheet), { message: "raised halfway down, it lands up" }).toBeCloseTo(PHONE.height * UP, -1)

    const manifest = await manifestOf(page, VIEW)
    const target = findingOrder(manifest.notes)[3]!
    await drag(page, p.sheet.locator('[data-part="panel-header"]'), 0.04 * PHONE.height, 12)
    await p.finding(target.N_Id).click()
    await settledOn(page, timelineFor(manifest), target.N_At.round, 5_000)
    await expect.poll(() => shownHeight(p.sheet), { message: "a short drag springs back up" }).toBeCloseTo(PHONE.height * UP, -1)
  })

  test("five tab presses in a second end on the last tab, highlight and all", async ({ page, settings }, info) => {
    await settings({ "delight.tabHighlight": true }, { tools: false })
    const p = panel(page)
    if (isPhone(info)) await p.raise.click()
    await expect(p.tab("Color")).toBeVisible()
    const order = ["Decay", "Color", "Decay", "Color", "Decay"] as const
    for (const tab of order) {
      await p.tab(tab).click()
      await page.waitForTimeout(200)
    }
    await expect(p.tab("Decay")).toHaveAttribute("aria-selected", "true")
    const want = await capBox(p.tab("Decay"))
    await expect.poll(async () => Math.abs((await clipBox(page.locator('[data-part="tab-highlight"]'))).left - want.left)).toBeLessThanOrEqual(1)
  })

  test("BBOX pressed five times fast ends pressed, with its boxes up", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const bbox = key(page, "Bbox")
    for (let i = 0; i < 5; i++) await bbox.click({ delay: 0 })
    await expect(bbox).toHaveAttribute("aria-pressed", "true")
    await expect(panel(page).boxes).toBeVisible()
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
    await page.evaluate(() => {
      const w = window as unknown as { __gaps: number[]; __last: number; __raf: number }
      w.__gaps = []
      w.__last = performance.now()
      const tick = (t: number) => {
        w.__gaps.push(t - w.__last)
        w.__last = t
        w.__raf = requestAnimationFrame(tick)
      }
      w.__raf = requestAnimationFrame(tick)
    })
    for (const yDistance of [-400, 400, -400, 400]) {
      await cdp.send("Input.synthesizeScrollGesture", { x: box.x + box.width / 2, y: box.y + box.height / 2, yDistance, speed: 600, gestureSourceType: "touch" })
    }
    const gaps = await page.evaluate(() => {
      const w = window as unknown as { __gaps: number[]; __raf: number }
      cancelAnimationFrame(w.__raf)
      return w.__gaps.slice(1)
    })
    const frame = 1000 / 60
    const dropped = gaps.reduce((n, g) => n + Math.max(0, Math.round(g / frame) - 1), 0)
    const share = dropped / (gaps.reduce((a, b) => a + b, 0) / frame)
    await info.attach("list scroll", { body: JSON.stringify({ frames: gaps.length, dropped, share }), contentType: "application/json" })
    expect.soft(share, "dropped frames while the list scrolls under the blur").toBeLessThanOrEqual(0.02)
  })
})

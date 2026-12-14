import type { Locator, Page } from "@playwright/test"
import { buildTimeline } from "../src/model/timeline"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEWS } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { deviceOf, inspector, isPhone } from "./probes/panel"
import { PERF_PROJECTS, throttle } from "./probes/perf"
import { SETTLE_MS, settledOn } from "./probes/timeline"

const PHONE = { width: 393, height: 852 }
// A desktop window short enough that both lists scroll.
const SHORT = { width: 1024, height: 540 }
const HALF = DEFAULTS["delight.vaulHalf"] / 100
const FULL = DEFAULTS["delight.vaulFull"] / 100

const waitFor = (browserName: string) => SETTLE_MS[browserName === "webkit" ? "webkit" : "default"]

// How much of the sheet shows above the bottom of the window.
const shownHeight = (sheet: Locator) => sheet.evaluate((el) => Math.round(window.innerHeight - el.getBoundingClientRect().top))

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
    if (/\/VaulSheet-[\w-]+\.js$/.test(r.url())) urls.push(r.url())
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
  test.skip(({ media }) => media === "video", "the delight parts never touch the media")

  // DL3, L9, ZM7: the sheet's snap points, its live stage at half, its drag and its touch-action.
  test("the Vaul sheet opens at half, drags to full, scrolls inside and closes on a downward drag", async ({ page, open, browserName }, info) => {
    test.skip(!isPhone(info), "Vaul runs on phones only")
    const timeout = waitFor(browserName)
    const p = inspector(page)
    const requested = vaulRequests(page)
    const H = page.viewportSize()!.height
    await open()
    await engine(page).ready()

    await page.getByRole("button", { name: "All notes" }).click()
    await expect.poll(() => shownHeight(p.sheet), { message: "opens at the half point", timeout }).toBeCloseTo(H * HALF, -1)
    expect(requested.length, "the Vaul chunk loads on a phone with delight.vaul on").toBeGreaterThan(0)
    expect(await p.sheet.evaluate((el) => getComputedStyle(el).touchAction)).toBe("none")
    await expect(page.locator('[data-part="sheet-backdrop"]'), "no backdrop at half").toBeHidden()

    // Non-modal at half: the stage still takes the pointer, and a tapped note scrubs in view.
    const hit = await page.locator('[data-region="stage"] canvas').evaluate((c) => {
      const r = c.getBoundingClientRect()
      return c.closest('[data-region="stage"]')!.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    })
    expect(hit, "the stage's centre is not under the sheet").toBe(true)
    const manifest = await manifestOf(page, VIEWS.image)
    await p.sheet.locator('[data-part="note-row"][data-note="n003"]').click()
    await settledOn(page, buildTimeline(manifest.transitions), manifest.notes.find((n) => n.N_Id === "n003")!.N_At.round, timeout)

    const handle = p.sheet.locator("[data-vaul-handle]")
    await drag(page, handle, -(FULL - HALF) * H)
    await expect.poll(() => shownHeight(p.sheet), { message: "drags to the full point", timeout }).toBeCloseTo(H * FULL, -1)
    await expect(page.locator('[data-part="sheet-backdrop"]'), "the backdrop at full").toBeVisible()

    // The list scrolls inside the sheet and never moves the page.
    const list = p.sheet.locator('[data-kit="scroll-area-viewport"]')
    expect(await list.evaluate((el) => getComputedStyle(el).overscrollBehaviorY)).toBe("contain")
    await list.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
    expect(await page.evaluate(() => [document.documentElement.scrollTop, document.body.scrollTop])).toEqual([0, 0])

    await drag(page, handle, H * 0.85)
    await expect(p.sheet, "closes on a downward drag").toBeHidden({ timeout })

    await page.getByRole("button", { name: "Open the full list" }).click()
    await expect.poll(() => shownHeight(p.sheet), { message: "the grab handle opens it at half", timeout }).toBeCloseTo(H * HALF, -1)
  })

  test("with delight.vaul off the ui-sdk drawer holds the full list and Vaul never loads", async ({ page, settings }, info) => {
    test.skip(!isPhone(info), "the full lists open in a sheet on phones only")
    const requested = vaulRequests(page)
    await settings({ "delight.vaul": false }, { tools: false })
    await page.getByRole("button", { name: "All notes" }).click()
    const drawer = page.getByRole("dialog", { name: "Notes" })
    await expect(drawer).toBeVisible()
    await expect(drawer.locator('[data-part="note-row"]').first()).toBeVisible()
    await drawer.getByRole("button", { name: "Close" }).click()
    await expect(drawer).toBeHidden()
    expect(requested).toEqual([])
  })

  // DL4: the blur sits over the list's end while rows remain below, and the last row always scrolls clear.
  for (const blur of [true, false]) {
    test(`the last row clears the blur at the end of each list, delight.blur ${blur ? "on" : "off"}`, async ({ page, settings }, info) => {
      test.skip(isPhone(info), "the lists sit in the inspector on wider layouts")
      test.skip(deviceOf(info) === "desktop-webkit", "the iPad covers the blur on WebKit")
      test.skip(!blur && deviceOf(info) !== "desktop-chromium", "without the blur the list is the kit's own, so one browser covers it")
      const requested = vaulRequests(page)
      await page.setViewportSize(SHORT)
      await settings({ "delight.blur": blur }, { tools: false })
      const p = inspector(page)
      await expect(p.region.locator('[data-part="tab-highlight"]'), "DL5 is off by default, so no highlight").toHaveCount(0)
      for (const tab of ["Notes", "Stats"] as const) {
        await p.tab(tab).click()
        const panel = p.region.getByRole("tabpanel")
        const viewport = panel.locator('[data-kit="scroll-area-viewport"]')
        const layer = panel.locator('[data-part="list-blur"]')
        const overflows = await viewport.evaluate((el) => el.scrollHeight > el.clientHeight + 1)
        expect(overflows, `${tab} scrolls at ${SHORT.width}×${SHORT.height}`).toBe(true)
        if (blur) await expect(layer, `${tab}: the blur shows while rows remain`).toBeVisible()
        else await expect(layer).toHaveCount(0)

        await viewport.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
        if (blur) await expect(layer, `${tab}: the blur hides at the end`).toBeHidden()
        const last = panel.locator('[data-part="list"] > :last-child')
        const [row, view] = [(await last.boundingBox())!, (await viewport.boundingBox())!]
        expect(row.y + row.height, `${tab}: the last row ends inside the list`).toBeLessThanOrEqual(view.y + view.height + 1)
      }
      expect(requested, "no Vaul off phones").toEqual([])
    })
  }

  // DL5: the highlight's clip lands on the chosen tab. The blur test above finds none while it is off.
  test("the tab highlight follows the chosen tab with delight.tabHighlight on", async ({ page, settings, browserName }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit" || deviceOf(info) === "ipad-pro-11", "the iPhone covers the highlight on WebKit")
    await settings({ "delight.tabHighlight": true }, { tools: false })
    const p = inspector(page)
    const highlight = p.region.locator('[data-part="tab-highlight"]')
    for (const tab of ["Stats", "Notes"] as const) {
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

// AX5 cases for the sheet, the tabs and the boxes. Chromium and Firefox only: software WebKit draws about one frame a
// second on CI, so "halfway through" is not a moment it can hit.
test.describe("@interrupt", () => {
  test.skip(({ media }) => media === "video", "the delight parts never touch the media")
  test.skip(({ browserName }) => browserName === "webkit", "software WebKit draws about one frame a second, too slow to interrupt mid-motion")

  test("the Vaul sheet reverses mid-motion, closes on Esc halfway, and takes a note tap mid-snap", async ({ page, open }, info) => {
    test.skip(deviceOf(info) !== "desktop-chromium", "one Chromium run at a phone's size covers Vaul's own drag")
    const p = inspector(page)
    await page.setViewportSize(PHONE)
    await open()
    await engine(page).ready()
    const all = page.getByRole("button", { name: "All notes" })

    await all.click()
    await page.keyboard.press("Escape")
    await expect(p.sheet, "Esc halfway through opening closes it").toBeHidden()
    await expect(all, "and focus goes back to the button that opened it").toBeFocused()

    await all.click()
    await page.waitForTimeout(150)
    await page.keyboard.press("Escape")
    await page.waitForTimeout(150)
    await all.click()
    await expect.poll(() => shownHeight(p.sheet), { message: "reopened halfway through closing, it lands at half" }).toBeCloseTo(PHONE.height * HALF, -1)

    const manifest = await manifestOf(page, VIEWS.image)
    const tl = buildTimeline(manifest.transitions)
    await drag(page, p.sheet.locator("[data-vaul-handle]"), -0.2 * PHONE.height, 4)
    await p.sheet.locator('[data-part="note-row"][data-note="n004"]').click()
    await settledOn(page, tl, manifest.notes.find((n) => n.N_Id === "n004")!.N_At.round, 5_000)
    const shown = await shownHeight(p.sheet)
    expect([HALF, FULL].some((s) => Math.abs(shown - s * PHONE.height) <= 5), `the sheet rests on a snap point, not at ${shown} px`).toBe(true)
  })

  test("five tab presses in a second end on the last tab, highlight and all", async ({ page, settings }) => {
    await settings({ "delight.tabHighlight": true }, { tools: false })
    const p = inspector(page)
    await expect(p.tab("Notes")).toBeVisible()
    const order = ["Stats", "Notes", "Stats", "Notes", "Stats"] as const
    for (const tab of order) {
      await p.tab(tab).click()
      await page.waitForTimeout(200)
    }
    await expect(p.tab("Stats")).toHaveAttribute("aria-selected", "true")
    const want = await capBox(p.tab("Stats"))
    await expect.poll(async () => Math.abs((await clipBox(p.region.locator('[data-part="tab-highlight"]'))).left - want.left)).toBeLessThanOrEqual(1)
  })

  test("a stat row pressed five times fast ends pressed, with its boxes up", async ({ page, open, media }, info) => {
    test.skip(isPhone(info), "the rows sit in the panel on wider layouts")
    const manifest = await manifestOf(page, VIEWS[media])
    await open()
    await engine(page).ready()
    await engine(page).send({ type: "TAP", to: manifest.frames[19]!.F_Round })
    await settledOn(page, buildTimeline(manifest.transitions), 20, 5_000)
    const p = inspector(page)
    await p.tab("Stats").click()
    const row = p.statRow("neon-sign")
    for (let i = 0; i < 5; i++) await row.click({ delay: 0 })
    await expect(row).toHaveAttribute("aria-pressed", "true")
    await expect(p.boxes).toBeVisible()
  })
})

// DL4's backdrop blur repaints as rows scroll under it, so list scrolling is measured with it on.
test.describe("@perf", () => {
  test("scrolling a list with delight.blur on drops at most 2% of frames", async ({ page, settings, media }, info) => {
    const project = info.project.name.split(":")[0]!
    test.skip(!PERF_PROJECTS.includes(project) || project === "desktop-webkit", "CDP's scroll gesture is Chromium's")
    test.skip(media === "video", "the list scrolls the same over either medium")
    test.setTimeout(120_000)
    const cdp = await page.context().newCDPSession(page)
    if (project === "touch-throttled") await throttle(cdp)
    else await page.setViewportSize(SHORT)
    await settings({ "delight.blur": true }, { tools: false })
    await engine(page).ready()
    const p = inspector(page)
    if (project === "touch-throttled") {
      await page.getByRole("button", { name: "All notes" }).click()
      await drag(page, p.sheet.locator("[data-vaul-handle]"), -(FULL - HALF) * page.viewportSize()!.height)
      await page.waitForTimeout(1000)
    }
    const viewport = (project === "touch-throttled" ? p.sheet : p.region).locator('[data-kit="scroll-area-viewport"]')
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

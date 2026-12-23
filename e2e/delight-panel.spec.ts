import type { Locator, Page } from "@playwright/test"
import { findingOrder } from "../src/model/notes"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { deviceOf, isPhone, panel, sheetSettled, showPanel, shownHeight, withNotes, type TabName } from "./probes/panel"
import { PERF_PROJECTS, recordDroppedFrames, throttle } from "./probes/perf"
import { SETTLE_MS, settledOn } from "./probes/timeline"

test.use({ notesEnabled: true })

// A desktop window short enough that the findings list scrolls in the panel card.
const SHORT = { width: 1024, height: 540 }
const UP = DEFAULTS["delight.vaulUp"] / 100
const PEEK = DEFAULTS["delight.vaulPeek"]

const waitFor = (browserName: string) => SETTLE_MS[browserName === "webkit" ? "webkit" : "default"]

// Presses on the middle of an element and moves dy down in steps, still pressed; release() lets go.
async function hold(page: Page, from: Locator, dy: number, steps = 12) {
  const box = (await from.boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) await page.mouse.move(x, y + (dy * i) / steps)
  return { release: () => page.mouse.up() }
}

async function drag(page: Page, from: Locator, dy: number, steps = 12) {
  await (await hold(page, from, dy, steps)).release()
}

// DL4 on the screen's glass: the list's own text fades out over blurHeight while rows remain below.
const fading = (viewport: Locator) =>
  viewport.evaluate((el) => {
    const cs = getComputedStyle(el)
    return cs.maskImage.includes("gradient") && parseFloat(cs.maskPosition.split(" ")[1] ?? "0") < -0.5
  })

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
  // DL3, L9: the one sheet rises to vaulUp on a tap, the stage stays live above it, and with DL3 on it follows a drag
  // and lands at whichever height the drag leaves it nearer.
  test("the sheet rises from its peek, keeps the stage live, scrolls inside and follows a drag", async ({ page, open, browserName }, info) => {
    test.skip(!isPhone(info), "the iPhone covers the sheet arrangement under a finger")
    const timeout = waitFor(browserName)
    const p = panel(page)
    const handle = p.sheet.locator('[data-part="panel-header"] h2')
    const H = page.viewportSize()!.height
    const travel = H * UP - PEEK
    await open()
    await engine(page).ready()

    await expect.poll(() => shownHeight(p.sheet), { message: "the header peeks at vaulPeek" }).toBeCloseTo(PEEK, 0)
    await handle.click()
    await expect(p.sheet).toHaveAttribute("data-snap", "up")
    await sheetSettled(page)
    expect(await shownHeight(p.sheet), "rises to vaulUp").toBeCloseTo(H * UP, -1)

    // Not modal: the stage still takes the pointer, and a tapped finding seeks in view.
    const hit = await page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]').evaluate((c) => {
      const r = c.getBoundingClientRect()
      return c.closest('[data-region="stage"]')!.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    })
    expect(hit, "the stage's centre is not under the sheet").toBe(true)
    const manifest = await manifestOf(page, VIEW)
    const target = findingOrder(manifest.notes)[2]!
    await showPanel(page, "Notes")
    await p.finding(target.N_Id).click()
    await settledOn(page, timelineFor(manifest), target.N_At.round, timeout)
    await expect(p.finding(target.N_Id)).toHaveAttribute("aria-current", "true")

    // The list scrolls inside the sheet and never moves the page.
    const list = p.sheet.locator('[data-part="finding-scroll"] [data-kit="scroll-area-viewport"]')
    expect(await list.evaluate((el) => getComputedStyle(el).overscrollBehaviorY)).toBe("contain")
    await list.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
    expect(await page.evaluate(() => [document.documentElement.scrollTop, document.body.scrollTop])).toEqual([0, 0])

    // Held 60 px down, the sheet's top is 60 px lower; let go short of halfway, it springs back up.
    const short = await hold(page, handle, 60)
    expect(await shownHeight(p.sheet), "follows the finger down").toBeCloseTo(H * UP - 60, -1)
    // A finger that rests before it lets go throws nothing.
    await page.waitForTimeout(150)
    await short.release()
    await sheetSettled(page)
    expect(await shownHeight(p.sheet), "springs back up").toBeCloseTo(H * UP, -1)

    await drag(page, handle, H * 0.4)
    await expect(p.sheet, "lowers on a drag down").toHaveAttribute("data-snap", "peek", { timeout })
    await sheetSettled(page)
    expect(await shownHeight(p.sheet)).toBeCloseTo(PEEK, 0)

    // From the peek it follows the finger up, and let go past halfway it lands up.
    const rise = await hold(page, handle, -(travel / 2 + 40), 8)
    expect(await shownHeight(p.sheet), "follows the finger up").toBeCloseTo(PEEK + travel / 2 + 40, -1)
    await rise.release()
    await expect(p.sheet).toHaveAttribute("data-snap", "up", { timeout })
    await sheetSettled(page)
    expect(await shownHeight(p.sheet)).toBeCloseTo(H * UP, -1)
  })

  test("with delight.vaul off the sheet moves on its key, a tap or a swipe, without following the finger", async ({ page, settings }, info) => {
    test.skip(!isPhone(info), "the iPhone covers the sheet arrangement under a finger")
    await settings({ "delight.vaul": false }, { tools: false })
    const p = panel(page)
    const handle = p.sheet.locator('[data-part="panel-header"] h2')
    const H = page.viewportSize()!.height

    const nudge = await hold(page, handle, -8, 2)
    expect(await shownHeight(p.sheet), "a nudge leaves it peeking").toBeCloseTo(PEEK, 0)
    await nudge.release()
    await drag(page, handle, -40, 4)
    await expect(p.sheet, "a swipe up raises it").toHaveAttribute("data-snap", "up")
    await sheetSettled(page)
    expect(await shownHeight(p.sheet)).toBeCloseTo(H * UP, -1)
    await expect(p.tabs).toBeVisible()
    await p.sheet.getByRole("radio", { name: "Notes" }).click()
    await expect(p.findings.locator('[data-part="finding"]').first()).toBeVisible()

    await p.close.click()
    await expect(p.sheet).toHaveAttribute("data-snap", "peek")
    await expect(p.raise, "focus stays on the key, which reads Show the analysis again").toBeFocused()
  })

  // Findings stay clear; Logs can fade on the dark glass. The last row always scrolls fully into view.
  for (const blur of [true, false]) {
    test(`Findings stay clear and the last row scrolls into view, delight.blur ${blur ? "on" : "off"}`, async ({ page, settings }, info) => {
      test.skip(isPhone(info), "the lists sit in the panel card on wider layouts")
      test.skip(deviceOf(info) === "desktop-webkit", "the iPad covers the blur on WebKit")
      test.skip(!blur && deviceOf(info) !== "desktop-chromium", "without the blur the list is the kit's own, so one browser covers it")
      await page.setViewportSize(SHORT)
      // Exercise overflowing content regardless of how many findings ship or how the device wraps them.
      const notes = Array.from({ length: 32 }, (_, i) => ({
        N_Id: `t${String(i + 1).padStart(3, "0")}`,
        N_At: "R01",
        N_Kind: "shown",
        N_Body: `Scroll fixture finding ${i + 1}`,
      }))
      await withNotes(page, () => notes)
      await settings({ "delight.blur": blur }, { tools: false })
      await showPanel(page, "Notes")
      const p = panel(page)
      await expect(p.findings).toBeVisible()
      await expect(p.findings.getByRole("listitem")).toHaveCount(notes.length)
      await expect(p.card.locator('[data-part="tab-highlight"]'), "DL5 is off by default, so no highlight").toHaveCount(0)
      const lists = [
        { name: "Findings", tab: null, part: "finding-scroll", end: "none" },
        { name: "Logs", tab: "Logs" as const, part: "logs", end: "fade" },
      ] as const
      for (const { name, tab, part, end } of lists) {
        if (tab) {
          await showPanel(page, "Data")
          await p.tab(tab).click()
        }
        const scroll = p.card.locator(`[data-part="${part}"]`)
        const viewport = scroll.locator('[data-kit="scroll-area-viewport"]')
        await expect(viewport).toBeVisible()
        const layer = scroll.locator('[data-part="list-blur"]')
        const shows = () => fading(viewport)
        const overflows = () => viewport.evaluate((el) => el.scrollHeight > el.clientHeight + 1)
        await expect.poll(overflows, { message: `${name} scrolls at ${SHORT.width}×${SHORT.height}` }).toBe(true)
        await expect(layer).toHaveCount(0)
        if (blur && end === "fade") await expect.poll(shows, { message: `${name}: text fades while rows remain` }).toBe(true)
        else expect(await shows(), `${name}: no fade`).toBe(false)

        // Rows can still be laying out when the list first scrolls, so it scrolls to the end until the end holds.
        await expect(async () => {
          await viewport.evaluate((el) => el.scrollTo({ top: el.scrollHeight }))
          if (blur && end === "fade") await expect.poll(shows, { message: `${name}: the fade goes at the end`, timeout: 1_000 }).toBe(false)
        }).toPass()
        const last = scroll.locator("ol > li:last-child")
        const [row, view] = [(await last.boundingBox())!, (await viewport.boundingBox())!]
        expect(row.y + row.height, `${name}: the last row ends inside the list`).toBeLessThanOrEqual(view.y + view.height + 1)
      }
    })
  }

  // Leo: on both displays the scrollbar keeps clear of the text, and fades out once scrolling stops.
  test("the scrollbar keeps clear of the text and fades once scrolling stops", async ({ page, open }, info) => {
    test.skip(!!info.project.use.hasTouch || deviceOf(info) === "desktop-webkit", "a wheel; Chromium and Firefox, with the lists in the panel card")
    await page.setViewportSize(SHORT)
    await open()
    const p = panel(page)
    for (const { name, tab, part } of [
      { name: "Findings", tab: null, part: "finding-scroll" },
      { name: "Logs", tab: "Logs" as const, part: "logs" },
    ]) {
      if (tab) await p.tab(tab).click()
      const scroll = p.card.locator(`[data-part="${part}"]`)
      const viewport = scroll.locator('[data-kit="scroll-area-viewport"]')
      const bar = scroll.locator('[data-kit="scroll-area-scrollbar"]')
      const opacity = () => bar.evaluate((el) => Number(getComputedStyle(el).opacity))
      await expect.poll(opacity, { message: `${name}: no scrollbar before it scrolls` }).toBe(0)
      await viewport.hover()
      await page.mouse.wheel(0, 120)
      await expect.poll(opacity, { message: `${name}: the scrollbar shows while it scrolls` }).toBeGreaterThan(0.9)
      const gap = await scroll.evaluate((root) => {
        const thumb = root.querySelector('[data-kit="scroll-area-thumb"]')!.getBoundingClientRect()
        const range = document.createRange()
        const text = document.createTreeWalker(root.querySelector("ol")!, NodeFilter.SHOW_TEXT)
        const ends: number[] = []
        for (let node = text.nextNode(); node; node = text.nextNode()) {
          range.selectNodeContents(node)
          for (const r of range.getClientRects()) if (r.width > 0 && r.bottom > thumb.top && r.top < thumb.bottom) ends.push(r.right)
        }
        return thumb.left - Math.max(...ends)
      })
      expect(gap, `${name}: the thumb clears the text`).toBeGreaterThanOrEqual(4)
      await expect.poll(opacity, { message: `${name}: and fades once scrolling stops`, timeout: 3_000 }).toBe(0)
    }
  })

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

  // DL3: the sheet follows the finger down from where it is up and settles at its peek, the stage growing back.
  test("a sheet drag drops at most 2% of frames on touch-throttled", async ({ page, open }, info) => {
    test.skip(info.project.name !== "touch-throttled", "touch-throttled")
    test.setTimeout(120_000)
    await throttle(await page.context().newCDPSession(page))
    await open()
    await engine(page).ready()
    const p = panel(page)
    const H = page.viewportSize()!.height
    await p.raise.click()
    await sheetSettled(page)
    const stop = await recordDroppedFrames(page)
    await drag(page, p.sheet.locator('[data-part="panel-header"]'), H * 0.4, 30)
    await expect(p.sheet).toHaveAttribute("data-snap", "peek", { timeout: 10_000 })
    await sheetSettled(page)
    const result = await stop()
    await info.attach("sheet drag", { body: JSON.stringify(result), contentType: "application/json" })
    expect.soft(result.share, "dropped frames while the sheet drags and closes").toBeLessThanOrEqual(0.02)
  })
})

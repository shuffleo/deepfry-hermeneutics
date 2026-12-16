import path from "node:path"
import type { Page } from "@playwright/test"
import { startOf } from "../src/model/timeline"
import { round } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { expect, pressSpace, soundsStarted, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { panel, showPanel } from "./probes/panel"
import { timeline } from "./probes/timeline"
import {
  droppedShare,
  ENDS,
  imageBox,
  lens,
  lensDistance,
  loupeKey,
  loupeProjects,
  magnifier,
  onImage,
  onePixel,
  recordRaf,
  waitHidden,
  waitShown,
} from "./probes/loupe"

const PUBLIC = path.resolve(import.meta.dirname, "../public")
// The plan's bar for a picture against its source.
const DHASH_MAX = 4
const ASPECT = 56 / 75
const near = (a: number, b: number, eps = 0.002) => Math.abs(a - b) <= eps
const readout = (page: Page) => page.locator('[data-part="loupe-readout"]')

test.describe("@loupe", () => {
  test.beforeEach(loupeProjects)

  test("the loupe key scales it in at the centre, names it, and hides it again", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const key = loupeKey(page)
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await key.click()
    await expect(key).toHaveAttribute("aria-pressed", "true")
    await waitShown(page, { x: 0.5, y: 0.5 })
    await expect(magnifier(page)).toHaveAccessibleName("Magnifier at 50% across, 50% down, 2.5 times")
    await expect(readout(page)).toHaveText("2.5×")
    await key.click()
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await expect(magnifier(page)).toHaveCount(0)
    await waitHidden(page)
    await expect(readout(page)).toHaveCount(0)
  })

  test("a click on the image shows it there, a second click glides it to the next spot, and a drag on the image does neither", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const b = await imageBox(page)
    const px = onePixel(b)
    const first = onImage(b, { x: 0.3, y: 0.4 })
    await page.mouse.click(first.x, first.y)
    await waitShown(page, { x: 0.3, y: 0.4 }, px)
    const second = onImage(b, { x: 0.7, y: 0.75 })
    await page.mouse.click(second.x, second.y)
    const atSecond = async () => {
      const l = await lens(page)
      return near(l!.x, 0.7, px) && near(l!.y, 0.75, px)
    }
    await expect.poll(atSecond, ENDS).toBe(true)

    const from = onImage(b, { x: 0.8, y: 0.15 })
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 12, from.y + 9, { steps: 4 })
    await page.mouse.up()
    await page.waitForTimeout(400)
    expect(await atSecond(), "the drag on the image left it at the second click").toBe(true)
  })

  test("opening from the image and dismissing from the lens both click and depress the loupe key", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const key = loupeKey(page)
    await key.evaluate((el) => {
      const animate = el.animate.bind(el)
      el.dataset.keyPresses = "0"
      el.animate = (...args) => {
        el.dataset.keyPresses = String(Number(el.dataset.keyPresses) + 1)
        return animate(...args)
      }
    })
    const p = onImage(await imageBox(page), { x: 0.4, y: 0.4 })
    const initial = (await soundsStarted(page)).length
    await page.mouse.click(p.x, p.y)
    await waitShown(page)
    await expect(key).toHaveAttribute("aria-pressed", "true")
    await expect(key).toHaveAttribute("data-key-presses", "1")
    const shown = (await soundsStarted(page)).length
    expect(shown).toBeGreaterThan(initial)
    await page.mouse.click(p.x, p.y)
    await waitHidden(page)
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await expect(key).toHaveAttribute("data-key-presses", "2")
    expect((await soundsStarted(page)).length).toBeGreaterThan(shown)
  })

  test("L shows it with focus on it, the arrows step it by 1% and 10% with Shift, and no frame step fires", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    const before = await e.position()
    await page.keyboard.press("l")
    await waitShown(page, { x: 0.5, y: 0.5 })
    await expect(magnifier(page)).toBeFocused()

    const steps: [string, number, number][] = [
      ["ArrowRight", 0.51, 0.5],
      ["Shift+ArrowRight", 0.61, 0.5],
      ["ArrowDown", 0.61, 0.5 + 0.01 * ASPECT],
      ["Shift+ArrowUp", 0.61, 0.5 + 0.01 * ASPECT - 0.1 * ASPECT],
      ["ArrowLeft", 0.6, 0.5 - 0.09 * ASPECT],
    ]
    for (const [key, x, y] of steps) {
      await page.keyboard.press(key)
      await expect.poll(async () => { const l = await lens(page); return near(l!.x, x, 1e-6) && near(l!.y, y, 1e-6) }, { message: key }).toBe(true)
    }
    await expect(magnifier(page)).toHaveAccessibleName("Magnifier at 60% across, 43% down, 2.5 times")
    const after = await e.position()
    expect(after.at, "the playhead stays put").toBe(before.at)
    expect((await e.transport()).filter((t) => t.type === "seek"), "no frame step").toEqual([])

    await page.keyboard.press("l")
    await expect(loupeKey(page)).toBeFocused()
    await waitHidden(page)
  })

  test("+ and - zoom, [ and ] resize, and Esc hides it and gives focus back to the loupe key", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    await page.keyboard.press("l")
    await waitShown(page)
    await page.keyboard.press("+")
    await expect.poll(async () => (await lens(page))!.zoom).toBeCloseTo(2.5 * 1.25, 6)
    await expect(readout(page)).toHaveText("3.1×")
    await expect(magnifier(page)).toHaveAccessibleName(/3\.1 times$/)
    await page.keyboard.press("-")
    await expect.poll(async () => (await lens(page))!.zoom).toBeCloseTo(2.5, 6)
    await page.keyboard.press("]")
    await expect.poll(async () => (await lens(page))!.r).toBeCloseTo(DEFAULTS["loupe.radius"] + 0.02, 6)
    await page.keyboard.press("[")
    await page.keyboard.press("[")
    await expect.poll(async () => (await lens(page))!.r).toBeCloseTo(DEFAULTS["loupe.radius"] - 0.02, 6)
    await page.keyboard.press("Escape")
    await expect(loupeKey(page)).toBeFocused()
    await expect(loupeKey(page)).toHaveAttribute("aria-pressed", "false")
    await waitHidden(page)
  })

  test("over the loupe the wheel zooms, Shift+wheel resizes and Option+wheel changes the distortion", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    await loupeKey(page).click()
    await waitShown(page)
    const c = onImage(await imageBox(page), { x: 0.5, y: 0.5 })
    await page.mouse.move(c.x, c.y)
    await page.mouse.wheel(0, -240)
    await expect.poll(async () => (await lens(page))!.zoom).toBeCloseTo(5, 1)
    await page.keyboard.down("Shift")
    await page.mouse.wheel(0, 240)
    await page.keyboard.up("Shift")
    await expect.poll(async () => (await lens(page))!.r).toBeCloseTo(DEFAULTS["loupe.radius"] / 2, 2)
    await page.keyboard.down("Alt")
    await page.mouse.wheel(0, 240)
    await page.keyboard.up("Alt")
    await expect.poll(async () => (await lens(page))!.exp).toBeCloseTo(DEFAULTS["loupe.exp"] / 2, 0)
    expect(await page.evaluate(() => scrollY), "the page does not scroll").toBe(0)
  })

  test("a drag moves it to the drop point, with nothing outside the stage taking a click and no text selected", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    await loupeKey(page).click()
    await waitShown(page, { x: 0.5, y: 0.5 })
    const b = await imageBox(page)
    const c = onImage(b, { x: 0.5, y: 0.5 })
    const grab = { x: c.x + 10, y: c.y + 6 }
    await page.mouse.move(grab.x, grab.y)
    await page.mouse.down()
    const card = (await panel(page).card.boundingBox())!
    await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2, { steps: 12 })
    const drop = { x: grab.x - 90, y: grab.y + 70 }
    await page.mouse.move(drop.x, drop.y, { steps: 12 })

    const during = await page.evaluate(() => {
      const key = [...document.querySelectorAll('[data-part="panel-card"] button')].find((b) => b.textContent?.trim() === "Loupe")!
      const r = key.getBoundingClientRect()
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return {
        panelInert: !!document.querySelector('[data-part="panel-card"]')!.closest("[inert]"),
        wheelInert: !!document.querySelector('[data-part="pagewheel"]')!.closest("[inert]"),
        stageInert: !!document.querySelector('[data-region="stage"]')!.closest("[inert]"),
        keyTakesClick: !!hit && key.contains(hit),
        selection: getSelection()?.toString() ?? "",
      }
    })
    expect(during).toEqual({ panelInert: true, wheelInert: true, stageInert: false, keyTakesClick: false, selection: "" })
    await page.mouse.up()

    const px = onePixel(b)
    const to = { x: (drop.x - 10 - b.x) / b.width, y: (drop.y - 6 - b.y) / b.height }
    await expect.poll(async () => { const l = await lens(page); return near(l!.x, to.x, px) && near(l!.y, to.y, px) }, ENDS).toBe(true)
    expect(await page.locator("[inert]").count(), "inert lifts on release").toBe(0)
    expect(await page.evaluate(() => getSelection()?.toString() ?? "")).toBe("")
  })

  // LP14, from Leo's feedback.
  test("a click on the loupe dismisses it and turns the LOUPE toggle off, and a click on the image brings it back there", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const b = await imageBox(page)
    const spot = onImage(b, { x: 0.3, y: 0.4 })
    await page.mouse.click(spot.x, spot.y)
    await waitShown(page, { x: 0.3, y: 0.4 }, onePixel(b))
    await expect(loupeKey(page)).toHaveAttribute("aria-pressed", "true")
    // A release 3 px from the press is still a click.
    await page.mouse.move(spot.x, spot.y)
    await page.mouse.down()
    await page.mouse.move(spot.x + 3, spot.y)
    await page.mouse.up()
    await waitHidden(page)
    await expect(loupeKey(page)).toHaveAttribute("aria-pressed", "false")
    await expect(magnifier(page)).toHaveCount(0)
    await page.mouse.click(spot.x, spot.y)
    await waitShown(page, { x: 0.3, y: 0.4 }, onePixel(b))
  })

  test("it stays up through play, magnifying what the stage draws", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    await loupeKey(page).click()
    await waitShown(page)
    await pressSpace(page)
    await expect.poll(async () => (await e.position()).at, ENDS).toBeGreaterThan(1500)
    expect(await lens(page)).toMatchObject({ scale: 1, opacity: 1, source: "stage", settledAt: null })
    await expect(loupeKey(page)).toHaveAttribute("aria-pressed", "true")
    await pressSpace(page)
  })

  test("on a settled frame the lens shows the zoom tier's own pixels, and never loads it for a frame no larger than the stage tier", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)

    await e.send({ type: "TAP", to: round(5) })
    await expect.poll(async () => (await e.position()).at, ENDS).toBe(startOf(tl, round(5)))
    const b = await imageBox(page)
    const c = onImage(b, { x: 0.5, y: 0.45 })
    await page.mouse.click(c.x, c.y)
    await waitShown(page)
    await page.waitForTimeout(500)
    expect((await lens(page))!.source, "R05 is 896 px across, under the 1008 px stage tier").toBe("stage")

    const r = round(20)
    const frame = manifest.frames[r - 1]!
    await e.send({ type: "TAP", to: r })
    await expect.poll(async () => (await e.position()).at, ENDS).toBe(startOf(tl, r))
    await expect.poll(async () => (await e.last())?.source, ENDS).toBe("still")
    await expect.poll(async () => (await lens(page))?.source, ENDS).toBe("zoom")
    const l = (await lens(page))!
    const d = await lensDistance(page, l, path.join(PUBLIC, "media", frame.F_Src.zoom), { w: frame.F_NatW, h: frame.F_NatH })
    expect(d, "dHash of the lens against the zoom tier").toBeLessThanOrEqual(DHASH_MAX)
    const zoomFetches = await page.evaluate(() => performance.getEntriesByType("resource").filter((e) => e.name.includes(".zoom.")).map((e) => e.name))
    expect(zoomFetches.map((u) => u.replace(/^.*\/frames\//, ""))).toEqual([frame.F_Src.zoom.replace(/^.*\/frames\//, "")])
  })

  // TL7: only the demo strip skims.
  test("on the demo strip, while a skim shows another frame, the lens magnifies that frame and not the playhead's @demo", async ({ page, demo }) => {
    await demo("/demo/")
    const e = engine(page)
    await e.ready()
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const r = round(20)
    await e.send({ type: "TAP", to: r })
    await expect.poll(async () => (await e.position()).at, ENDS).toBe(startOf(tl, r))
    await expect.poll(async () => (await e.last())?.source, ENDS).toBe("still")
    const b = await imageBox(page)
    const c = onImage(b, { x: 0.5, y: 0.45 })
    await page.mouse.click(c.x, c.y)
    await expect.poll(async () => (await lens(page))?.source, ENDS).toBe("zoom")

    // The strip's first pixel skims to R01's start: a settled frame no larger than the stage tier.
    const p = await timeline(page).stripPoint(0, manifest.frames.length)
    await page.mouse.move(p.x, p.y, { steps: 4 })
    await expect.poll(async () => (await e.last())?.requested, ENDS).toBe(0)
    await expect.poll(async () => (await e.last())?.source, { message: "the skim settles on R01's still", ...ENDS }).toBe("still")
    await expect.poll(async () => (await lens(page))?.source, ENDS).toBe("stage")
    expect((await e.position()).at, "the playhead stays on R20").toBe(startOf(tl, r))
    await expect(magnifier(page)).toHaveCount(1)
  })

  // PN11: n003 (R11) and n008 (R36) carry areas.
  test("a finding with an area borrows the loupe once its seek lands, and Esc on the magnifier ends the inspection with it", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const findings = panel(page)
    await findings.finding("n003").click()
    await waitShown(page, { x: 0.5, y: 0.35 })
    await expect(magnifier(page)).toHaveAccessibleName("Magnifier at 50% across, 35% down, 2.5 times")
    // The page's Esc ends the inspection, and the loupe goes back to what the user had: nothing.
    await page.keyboard.press("Escape")
    await waitHidden(page)

    await findings.finding("n008").click()
    await waitShown(page, { x: 0.3, y: 0.6 })
    await magnifier(page).focus()
    await page.keyboard.press("Escape")
    await waitHidden(page)
    await expect(loupeKey(page)).toBeFocused()
    // A tap on the finding being inspected clears it, so this one shows the loupe only if Esc ended the inspection.
    await findings.finding("n008").click()
    await waitShown(page, { x: 0.3, y: 0.6 })
    await pressSpace(page)
    await waitHidden(page)
    await pressSpace(page)
  })
})

// ZM10: on touch the key shows a fixed loupe at the image's centre with the desktop loupe's look.
test.describe("@loupe on touch", () => {
  test("touch profiles find the loupe key, which shows the loupe at the image's centre and hides it again", async ({ page, open }, info) => {
    test.skip(!info.project.use.hasTouch, "the desktop loupe has the specs above")
    await open()
    await engine(page).ready()
    const key = loupeKey(page)
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await key.click()
    await waitShown(page, { x: 0.5, y: 0.5 })
    await expect(page.locator('[data-part="loupe"]')).toHaveAttribute("aria-label", "Magnifier at 50% across, 50% down, 2.5 times")
    expect(await lens(page)).toMatchObject({ r: DEFAULTS["loupe.radius"], zoom: DEFAULTS["loupe.zoom"] })
    await key.click()
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await waitHidden(page)
  })

  test("a finding with an area still shows its loupe, and a tap on it dismisses it and ends the inspection", async ({ page, open }, info) => {
    test.skip(!info.project.use.hasTouch, "the desktop loupe has the specs above")
    await open()
    // PN11 holds on every device.
    await engine(page).ready()
    await showPanel(page)
    const findings = panel(page)
    await findings.finding("n003").click()
    await waitShown(page, { x: 0.5, y: 0.35 })
    // A raised sheet can hide the rest of the page from assistive tech, so read the label itself.
    const loupe = page.locator('[data-part="loupe"]')
    await expect(loupe).toHaveAttribute("aria-label", "Magnifier at 50% across, 35% down, 2.5 times")
    // LP14, ZM10
    await loupe.tap()
    await waitHidden(page)
    // A tap on the finding being inspected clears it, so this one shows the loupe only if the tap ended the inspection.
    await findings.finding("n003").click()
    await waitShown(page, { x: 0.5, y: 0.35 })
  })
})

test.describe("@delight", () => {
  test.beforeEach(loupeProjects)
  const label = (page: Page) => page.locator('[data-part="plus-label"]')

  test("DL6 off: no + label over the stage", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const c = onImage(await imageBox(page), { x: 0.4, y: 0.5 })
    await page.mouse.move(c.x - 20, c.y)
    await page.mouse.move(c.x, c.y, { steps: 4 })
    await page.waitForTimeout(DEFAULTS["delight.plusLagMs"] * 2)
    await expect(label(page)).toBeHidden()
  })

  test("DL6 on: the + label settles beside the pointer, hidden from assistive tech, and goes while the loupe shows", async ({ page, settings }) => {
    await settings({ "delight.plusCursor": true }, { tools: false })
    await engine(page).ready()
    const p = onImage(await imageBox(page), { x: 0.3, y: 0.6 })
    await page.mouse.move(p.x - 30, p.y + 10)
    await page.mouse.move(p.x, p.y, { steps: 5 })
    await expect(label(page)).toBeVisible()
    await expect(label(page)).toHaveAttribute("aria-hidden", "true")
    expect(await label(page).evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none")
    const offset = DEFAULTS["delight.plusOffsetPx"]
    await expect
      .poll(async () => {
        const b = (await label(page).boundingBox())!
        const dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.width))
        const dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.height))
        return Math.hypot(dx, dy)
      }, ENDS)
      .toBeLessThanOrEqual(offset + 1)
    await page.keyboard.press("l")
    await expect(label(page)).toBeHidden()
    await page.keyboard.press("Escape")
    await waitHidden(page)
    await page.mouse.move(p.x + 5, p.y)
    await expect(label(page)).toBeVisible()
  })
})

test.describe("@perf", () => {
  test("loupe: dropped frames over a 2 s drag, and the zoom tier in the lens at 20 Mbps", async ({ page, open, browserName }, info) => {
    test.skip(!["desktop-chromium", "desktop-webkit"].includes(info.project.name), "the loupe's perf runs on the desktop perf projects")
    test.setTimeout(120_000)
    await open()
    const e = engine(page)
    await e.ready()
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const r = round(20)
    await e.send({ type: "TAP", to: r })
    await expect.poll(async () => (await e.position()).at, ENDS).toBe(startOf(tl, r))
    await expect.poll(async () => (await e.last())?.source, ENDS).toBe("still")

    // 20 Mbps over CDP in Chromium; WebKit has no network throttle, so its number is the VM's loopback.
    if (browserName === "chromium") {
      const cdp = await page.context().newCDPSession(page)
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 20, downloadThroughput: (20e6 / 8) | 0, uploadThroughput: (20e6 / 8) | 0 })
    }
    const b = await imageBox(page)
    const c = onImage(b, { x: 0.5, y: 0.5 })
    await page.mouse.click(c.x, c.y)
    await expect.poll(async () => (await lens(page))?.zoomAt ?? null, { timeout: 20_000 }).not.toBeNull()
    const shown = (await lens(page))!
    const toZoomMs = shown.zoomAt! - shown.settledAt!

    await page.mouse.move(c.x, c.y)
    await page.mouse.down()
    const stop = await recordRaf(page)
    const started = Date.now()
    for (let i = 0; Date.now() - started < 2000; i++) {
      const a = (i / 60) * Math.PI
      await page.mouse.move(c.x + Math.cos(a) * b.width * 0.25, c.y + Math.sin(a) * b.height * 0.25)
      await page.waitForTimeout(8)
    }
    const ts = await stop()
    await page.mouse.up()
    const dropped = droppedShare(ts)

    const result = { project: info.project.name, toZoomMs: Math.round(toZoomMs), dropped: Number(dropped.toFixed(4)), rafFrames: ts.length }
    await info.attach(`loupe-perf-${info.project.name}.json`, { body: JSON.stringify(result, null, 2), contentType: "application/json" })
    expect.soft(dropped, "dropped frames over a 2 s drag").toBeLessThanOrEqual(0.02)
    expect.soft(toZoomMs, "settled frame to the zoom tier in the lens, ms").toBeLessThanOrEqual(300)
  })
})

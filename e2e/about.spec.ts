import path from "node:path"
import AxeBuilder from "@axe-core/playwright"
import { devices } from "@playwright/test"
import { readChunkReport, staticClosure } from "../vite-plugins/chunk-report"
import { aboutDialog, aboutKey, aboutProjects, DEFAULTS, ENDS, gsapTime, isSettledOpen, largestGsapStep, press, recordFrames, touches, untransformed, waitSettledOpen, warmAbout } from "./about-motion"
import { expect, test } from "./fixtures"
import { panel } from "./probes/panel"

const ROOT = path.resolve(import.meta.dirname, "..")

test.describe("@about", () => {
  test.beforeEach(aboutProjects)

  test("opens with a click or a tap, and Esc closes it and gives focus back to the key", async ({ page, open }, info) => {
    await open()
    await press(aboutKey(page), info)
    const dialog = aboutDialog(page)
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole("heading", { name: "About HK-Maxxing" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden(ENDS)
    await expect(aboutKey(page)).toBeFocused()
  })

  test("opens with Enter, and its close key closes it and gives focus back to the key", async ({ page, open }, info) => {
    await open()
    await aboutKey(page).focus()
    await page.keyboard.press("Enter")
    const dialog = aboutDialog(page)
    await expect(dialog).toBeVisible()
    await press(dialog.getByRole("button", { name: "Close" }), info)
    await expect(dialog).toBeHidden(ENDS)
    await expect(aboutKey(page)).toBeFocused()
  })

  test("a press on the backdrop closes it and gives focus back to the key", async ({ page, open }, info) => {
    await open()
    await press(aboutKey(page), info)
    const dialog = aboutDialog(page)
    await waitSettledOpen(page)
    const box = (await dialog.boundingBox())!
    const x = box.x + box.width / 2
    const y = box.y / 2
    expect(y, "the backdrop shows above the dialog").toBeGreaterThan(2)
    if (touches(info)) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
    await expect(dialog).toBeHidden(ENDS)
    await expect(aboutKey(page)).toBeFocused()
  })

  test("the page behind is inert and keeps still while it is open", async ({ page, open }, info) => {
    await open()
    const stage = page.locator('[data-region="stage"]')
    const before = await stage.boundingBox()
    await press(aboutKey(page), info)
    await waitSettledOpen(page)
    // The dialog keeps live regions usable, so it marks the page's parts inert rather than one ancestor of them.
    const behind = await page.evaluate(() => {
      const dialog = document.querySelector('[data-part="about"]')!
      const controls = [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]")].filter((el) => !dialog.contains(el))
      return { controls: controls.length, live: controls.filter((el) => !el.closest("[inert]")).map((el) => el.getAttribute("aria-label") ?? (el.textContent?.trim() || el.tagName)) }
    })
    expect(behind.controls, "controls behind the dialog").toBeGreaterThan(0)
    expect(behind.live, "controls behind the dialog outside an inert ancestor").toEqual([])
    expect(await stage.boundingBox()).toEqual(before)
  })

  test("on phones it fills the width inside the safe areas", async ({ page, open }, info) => {
    test.skip(info.project.name !== "iphone-16", "the phone profile")
    await open()
    await press(aboutKey(page), info)
    await waitSettledOpen(page)
    const box = (await aboutDialog(page).boundingBox())!
    const width = devices["iPhone 16"].viewport.width
    expect(box.width, "fills the width").toBeGreaterThanOrEqual(width - 2 * 16)
    expect(Math.abs(box.x - (width - box.x - box.width)), "centred").toBeLessThan(1)
  })

  // Leo's iPhone cut off its foot under the browser's toolbar.
  test("on phones it hangs from the top and ends inside the smallest viewport, upright, sideways or short", async ({ page, open }, info) => {
    test.skip(info.project.name !== "iphone-16", "the phone profile")
    for (const viewport of [devices["iPhone 16"].viewport, devices["iPhone 16 landscape"].viewport, { width: 375, height: 480 }]) {
      await page.setViewportSize(viewport)
      await open()
      await press(aboutKey(page), info)
      await waitSettledOpen(page)
      const box = (await aboutDialog(page).boundingBox())!
      const small = await page.evaluate(() => {
        const probe = document.body.appendChild(Object.assign(document.createElement("div"), { style: "position: fixed; height: 100svh" }))
        const height = probe.getBoundingClientRect().height
        probe.remove()
        return height
      })
      const at = `${viewport.width}×${viewport.height}`
      expect(Math.abs(box.y - 16), `hangs 16 px from the top at ${at}`).toBeLessThan(0.5)
      expect(box.y + box.height, `ends 16 px inside the smallest viewport at ${at}`).toBeLessThanOrEqual(small - 16 + 0.5)
      await expect(aboutDialog(page).getByRole("button", { name: "Close" })).toBeInViewport({ ratio: 1 })
      await page.keyboard.press("Escape")
      await expect(aboutDialog(page)).toBeHidden(ENDS)
    }
  })

  test("on the iPhone its copy scrolls inside it and the page behind does not move", async ({ page, open }, info) => {
    test.skip(info.project.name !== "iphone-16", "the phone profile")
    // Landscape is the iPhone's shortest view, where any About copy overflows.
    await page.setViewportSize(devices["iPhone 16 landscape"].viewport)
    await open()
    await press(aboutKey(page), info)
    await waitSettledOpen(page)
    const body = aboutDialog(page).locator('[data-part="about-body"]')
    const page0 = await page.evaluate(() => ({ y: scrollY, root: document.querySelector('[data-part="editor"]')!.getBoundingClientRect().y }))
    const metrics = await body.evaluate((el) => ({ overflow: el.scrollHeight - el.clientHeight, contain: getComputedStyle(el).overscrollBehaviorY }))
    expect(metrics.overflow, "the copy is taller than the dialog").toBeGreaterThan(0)
    expect(metrics.contain).toBe("contain")
    await body.focus()
    await page.keyboard.press("End")
    await expect.poll(() => body.evaluate((el) => Math.round(el.scrollTop))).toBe(metrics.overflow)
    await page.keyboard.press("End")
    await page.keyboard.press("PageDown")
    expect(await page.evaluate(() => ({ y: scrollY, root: document.querySelector('[data-part="editor"]')!.getBoundingClientRect().y }))).toEqual(page0)
    await expect(aboutDialog(page).getByRole("button", { name: "Close" })).toBeInViewport()
  })

  // L1: a landscape phone is wide enough for the split arrangement, so ABOUT sits in the panel card's toolbar.
  test("in landscape the phone splits, and the ABOUT key in the panel's toolbar opens it", async ({ page, open }, info) => {
    test.skip(info.project.name !== "iphone-16", "the phone in landscape")
    await page.setViewportSize(devices["iPhone 16 landscape"].viewport)
    await open()
    await expect(page.locator('[data-layout="split"][data-device="phone"]')).toBeVisible()
    const key = panel(page).card.getByRole("button", { name: "About" })
    await press(key, info)
    await expect(aboutDialog(page)).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(aboutDialog(page)).toBeHidden(ENDS)
    await expect(key).toBeFocused()
  })

  test("under reduced motion it only fades, and its text shows whole", async ({ page, open }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await open()
    const stop = await recordFrames(page)
    await press(aboutKey(page), info)
    await waitSettledOpen(page)
    await page.keyboard.press("Escape")
    await expect(aboutDialog(page)).toBeHidden(ENDS)
    const { frames } = await stop()
    const shown = frames.filter((f) => f.mounted)
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.filter((f) => !untransformed(f)).map((f) => f.transform), "no morph, nothing moves or scales").toEqual([])
    expect(shown.every((f) => f.scrambling === 0), "no scramble").toBe(true)
    // From the last frame before the fade to its first opaque one on GSAP's clock, give or take a frame either end.
    const from = shown.findLast((f) => f.motion === "opening" && f.opacity === 0)!.t
    const to = shown.find((f) => f.opacity === 1)!.t
    expect(gsapTime(shown, from, to), "the fade takes a11y.reducedFadeMs").toBeLessThanOrEqual(DEFAULTS["a11y.reducedFadeMs"] + 2 * largestGsapStep(shown))
  })

  test("axe finds nothing while it is open", async ({ page, open }, info) => {
    await open()
    await press(aboutKey(page), info)
    await waitSettledOpen(page)
    const { violations } = await new AxeBuilder({ page }).include('[data-part="about"]').analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([])
  })

  test("GSAP Flip loads in the About chunk, outside the editor's", async ({}, info) => {
    test.skip(info.project.name !== "desktop-chromium", "reads the build once")
    const chunks = readChunkReport(ROOT)
    const flip = chunks.filter((c) => c.modules.some((m) => /^node_modules\/gsap\/(dist\/)?Flip\.js$/.test(m)))
    expect(flip.map((c) => c.modules.includes("src/app/About.tsx"))).toEqual([true])
    const editor = staticClosure(chunks, chunks.filter((c) => c.modules.includes("src/app/Editor.tsx")))
    expect(editor.flatMap((c) => c.modules).filter((m) => /Flip|src\/app\/About\.tsx/.test(m))).toEqual([])
  })
})

test.describe("@perf", () => {
  test("About settles within about.openMs of the press, with the content fade counted in", async ({ page, open, browserName }, info) => {
    // desktop-chromium and touch-throttled. WebKit draws the open dialog at 2 to 4 frames a second in this VM's
    // software renderer, so its time says nothing of Safari's, and Firefox is not a perf project.
    test.skip(browserName !== "chromium", "Chromium's desktop and touch-throttled projects")
    const throttled = info.project.name === "touch-throttled"
    if (throttled) {
      const cdp = await page.context().newCDPSession(page)
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 100, downloadThroughput: (10e6 / 8) | 0, uploadThroughput: (10e6 / 8) | 0 })
    }
    await open()
    await page.waitForLoadState("networkidle")
    await warmAbout(page)
    const stop = await recordFrames(page)
    await press(aboutKey(page), info)
    await waitSettledOpen(page)
    const { writes, inputs } = await stop()
    const start = inputs.find((i) => i.type === "pointerdown")!.t
    // GSAP writes the settled look in the tick that draws it, so that write times the frame that shows it.
    const settled = writes.find((f) => f.t > start && isSettledOpen(f))!
    const elapsed = settled.t - start
    await info.attach("open-to-settled", { body: `${elapsed.toFixed(1)} ms`, contentType: "text/plain" })
    expect(elapsed).toBeLessThanOrEqual(DEFAULTS["about.openMs"] + (throttled ? 240 : 90))
  })

  test("the scramble drops at most 2% of frames on touch-throttled", async ({ page, open }, info) => {
    test.skip(info.project.name !== "touch-throttled", "touch-throttled")
    const cdp = await page.context().newCDPSession(page)
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
    await open()
    await page.waitForLoadState("networkidle")
    await warmAbout(page)
    const stop = await recordFrames(page)
    await press(aboutKey(page), info)
    await page.waitForFunction(() => {
      const c = document.querySelector('[data-part="about"]')
      return !!c && c.getAttribute("data-motion") === "open" && c.querySelectorAll("[data-scrambling]").length === 0
    })
    const { frames } = await stop()
    // The scramble runs from the content fade's start to the last block's end. The mount and the morph before it
    // count in the open-to-settled time above.
    const from = frames.findIndex((f) => f.content > 0)
    const to = frames.findLastIndex((f) => f.scrambling > 0)
    const scrambling = frames.slice(from, to + 1)
    const gaps = scrambling.slice(1).map((f, i) => f.t - scrambling[i].t)
    const frame = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)]
    const dropped = gaps.filter((g) => g > frame * 1.5).length
    await info.attach("scramble frames", { body: `${dropped} of ${gaps.length} dropped, ${frame.toFixed(1)} ms a frame`, contentType: "text/plain" })
    expect(dropped / gaps.length).toBeLessThanOrEqual(0.02)
  })
})

import fs from "node:fs"
import path from "node:path"
import { devices, type Page, type TestInfo } from "@playwright/test"
import sharp from "sharp"
import { FlashCheck } from "../scripts/flash-check"
import { expect, test } from "./fixtures"
import { intro, press } from "./probes/intro"
import { outro } from "./probes/outro"

const T0 = new Date("2026-12-14T00:00:00Z")
// 30 captures a second of the page's time: steps of 33, 33 and 34 ms.
const STEPS = [33, 33, 34]
const OUT = path.resolve(import.meta.dirname, "../test-results/flash")

// From the first paint through the handover to the editor, a capture every 1/30 s of the page's clock: the manual
// sends are pressed as soon as Send turns active, the outro's tap as soon as it is offered.
async function captureIntro(page: Page, info: TestInfo, name: string) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
  await page.goto(`/?${new URLSearchParams({ v: "hk.nano-banana-pro" })}`)
  const ui = intro(page)
  await expect(ui.root).toBeVisible()
  const view = page.viewportSize()!
  const check = new FlashCheck(view.width, view.height)
  // The last second of captures, kept to save the worst one.
  const ring: { t: number; png: Buffer }[] = []
  let worst: { t: number; png: Buffer }[] = []
  let t = 0
  let after = 0
  for (let i = 0; i < 60 * 30 && after < 15; i++) {
    const png = await page.screenshot({ scale: "css", animations: "allow" })
    const { data } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    ring.push({ t, png })
    if (ring.length > 31) ring.shift()
    if (check.push(data, t)) worst = [...ring]
    const state = await page.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-part="intro"]')
      return { gone: !root, step: root?.dataset.step, phase: root?.dataset.phase, send: !document.querySelector('[aria-label="Send message"][aria-disabled]') }
    })
    if (state.gone) after++
    else if (state.phase === "intro" && state.step === "ready" && state.send) await press(ui.send, info)
    else if (state.phase === "outro" && state.step === "awaiting-tap") await press(outro(page).tap, info)
    const step = STEPS[i % STEPS.length]!
    await page.clock.runFor(step)
    t += step
  }
  expect(after, "the intro handed over to the editor").toBeGreaterThan(0)
  const report = check.report()
  fs.mkdirSync(path.join(OUT, name), { recursive: true })
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(report, null, 2))
  for (const w of worst) fs.writeFileSync(path.join(OUT, name, `${String(Math.round(w.t)).padStart(6, "0")}.png`), w.png)
  await info.attach(`${name}.json`, { path: path.join(OUT, `${name}.json`) })
  return report
}

// IN11 and the Flash check section: at most 3 general and 3 red flashes in any second of any field, from the first
// paint through the handover, at 1440 × 900 and at the iPhone 16's viewport, with and without reduced motion.
// Chromium runs it: WebKit draws the intro's blurred layers about once a second here, too slowly for 1,000 captures.
test.describe("@flash", () => {
  test.beforeEach(({ browserName }, info) => {
    info.skip(browserName !== "chromium" || !info.project.name.startsWith("desktop-chromium:image"), "Chromium captures 30 frames a second of the page's time")
  })

  for (const [where, use] of [
    ["1440 × 900", {}],
    ["iPhone 16", { viewport: devices["iPhone 16"].viewport, hasTouch: true, isMobile: true }],
  ] as const) {
    test.describe(where, () => {
      test.use(use)
      for (const still of [false, true]) {
        test(`the intro and stack-grid never flash more than 3 times a second${still ? " under reduced motion" : ""}`, async ({ page }, info) => {
          test.setTimeout(900_000)
          if (still) await page.emulateMedia({ reducedMotion: "reduce" })
          const name = `stack-grid-${where.replace(/\W+/g, "-").toLowerCase()}${still ? "-reduced" : ""}`
          const report = await captureIntro(page, info, name)
          expect(report.worst.flashes, JSON.stringify(report.worst)).toBeLessThanOrEqual(3)
          expect(report.worst.red, JSON.stringify(report.worst)).toBeLessThanOrEqual(3)
          expect(report.pass).toBe(true)
        })
      }
    })
  }
})

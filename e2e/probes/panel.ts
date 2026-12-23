import { expect, type Locator, type Page, type TestInfo } from "@playwright/test"
import type { Note } from "../../src/model/types"
import type { DeviceName } from "../devices"
import { SETTLE_MS } from "./timeline"

export const deviceOf = (info: TestInfo) => info.project.name as DeviceName | "touch-throttled"
export const isPhone = (info: TestInfo) => deviceOf(info) === "iphone-16"
// Each test on CI's software WebKit costs about half a minute, and the iPhone and the iPad run WebKit too, so a check
// that reads the same at every desktop size skips desktop WebKit.
export const WEBKIT_DUPLICATE = "the iPhone and the iPad cover this on WebKit"

export type TabName = "Color" | "Decay" | "Contrast" | "Counts" | "Logs"

// The panel's parts wherever the arrangement puts them: the panel card when split, the raised sheet otherwise. The
// sheet arrangement always has the one sheet; peeking, it shows its header and the key that raises it, and the rest
// is inert below the edge.
export function panel(page: Page) {
  const shown = page.locator('[data-part="panel-card"], [data-part="panel-sheet"][data-snap="up"]')
  return {
    card: page.locator('[data-part="panel-card"]'),
    sheet: page.locator('[data-part="panel-sheet"]'),
    raise: page.getByRole("button", { name: "Show the analysis" }),
    close: page.locator('[data-part="panel-sheet"]').getByRole("button", { name: "Close" }),
    tabs: shown.getByRole("tablist", { name: "Measures" }),
    tab: (name: TabName) => shown.getByRole("tab", { name, exact: true }),
    tabPanel: shown.getByRole("tabpanel"),
    readout: (id: string) => shown.locator(`[data-part="readout"][data-metric="${id}"]`),
    chart: shown.locator('[data-part="chart"]:visible'),
    screenDisplay: shown.locator('[data-part="screen"]:not([data-tag-figures], [data-tag-visualization]) > [data-kit="display"]:not([data-part])'),
    findings: shown.getByRole("list", { name: "Findings" }),
    finding: (id: string) => shown.locator(`[data-part="finding"][data-row="${id}"]`),
    currentFindings: shown.locator('[data-part="finding"][aria-current="true"]'),
    logRow: (round: number) => shown.locator(`[data-part="log-row"][data-row="${round}"]`),
    boxes: page.locator('[data-part="boxes"]'),
  }
}

// Raises the sheet in the sheet arrangement and waits for it to land; the split arrangement shows the panel already.
export async function showPanel(page: Page, section: "Data" | "Tags" | "Notes" = "Data") {
  const p = panel(page)
  const layout = page.locator("[data-layout]")
  await expect(layout).toBeVisible()
  if ((await layout.getAttribute("data-layout")) !== "sheet") {
    const mobile = (await layout.getAttribute("data-device")) !== "desktop"
    if (mobile) {
      const stop = p.card.getByRole("radio", { name: section, exact: true })
      if ((await stop.getAttribute("aria-checked")) !== "true") await stop.click()
    } else if (section === "Tags") {
      const bbox = key(page, "Bbox")
      if ((await bbox.getAttribute("aria-pressed")) !== "true") await bbox.click()
    }
    return
  }
  if ((await p.sheet.getAttribute("data-snap")) !== "up") {
    await p.raise.click()
    await sheetSettled(page)
  }
  const stop = p.sheet.getByRole("radio", { name: section, exact: true })
  if ((await stop.getAttribute("aria-checked")) !== "true") await stop.click()
}

// How much of the sheet shows above the window's bottom edge.
export const shownHeight = (sheet: Locator) => sheet.evaluate((node) => Math.round(window.innerHeight - node.getBoundingClientRect().top))

// Resolves once the sheet has stopped sliding and the stage and the wheel row have stopped following it. Software
// WebKit on CI draws about once a second, and a slide takes a few of its frames to start, end and drop.
export async function sheetSettled(page: Page) {
  const webkit = page.context().browser()?.browserType().name() === "webkit"
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            ['[data-part="panel-sheet"]', '[data-region="stage"]', '[data-region="timeline"]', '[data-region="top"]']
              .flatMap((s) => [...document.querySelectorAll(s)])
              .flatMap((el) => el.getAnimations()).length,
        ),
      { message: "the sheet and the stage settle", timeout: SETTLE_MS[webkit ? "webkit" : "default"] },
    )
    .toBe(0)
}

// The toolbar key by its label, wherever the arrangement puts it.
export const key = (page: Page, name: "Loupe" | "Bbox" | "About" | "Play" | "Developer mode"): Locator =>
  page.getByRole("button", { name, exact: true })

// A tap on a touch screen, a click otherwise.
export const press = (target: Locator, info: TestInfo) => (info.project.use.hasTouch ? target.tap() : target.click())

// The page wheel, which names the frame on screen now that the LCD is gone.
export const wheel = (page: Page) => page.getByRole("slider", { name: "Frames" })

export async function expectFrame(page: Page, r: number, options: { timeout?: number; message?: string } = {}) {
  await expect(wheel(page), options.message).toHaveAttribute("aria-valuenow", String(r), { timeout: options.timeout })
}

// The kit hover card that is open, wherever ui-sdk renders it.
export const openCard = (page: Page) => page.locator("[data-hover-card]:visible")

// Focus by keyboard, as a hover card opens on focus-visible.
export async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return
    await page.keyboard.press("Tab")
  }
  throw new Error("Tab never reached it")
}

// Every frame for `ms`: the most hover cards on screen at once, and the titles of all that showed.
export const watchCards = (page: Page, ms: number) =>
  page.evaluate(
    (ms) =>
      new Promise<{ most: number; titles: string[] }>((done) => {
        const titles = new Set<string>()
        let most = 0
        const end = performance.now() + ms
        const look = () => {
          const cards = [...document.querySelectorAll<HTMLElement>("[data-hover-card]")].filter((c) => c.checkVisibility())
          most = Math.max(most, cards.length)
          for (const c of cards) titles.add(c.querySelector("strong")?.textContent ?? "")
          if (performance.now() < end) requestAnimationFrame(look)
          else done({ most, titles: [...titles] })
        }
        look()
      }),
    ms,
  )

type ManifestNote = Omit<Note, "N_At"> & { N_At: string }

// Serves the view's manifest with its notes changed, for findings the committed content does not have yet. Call it
// before the page loads.
export async function withNotes(page: Page, change: (notes: ManifestNote[]) => ManifestNote[]) {
  await page.route(/\/media\/[^/]+\/manifest\.[\w-]+\.json$/, async (route) => {
    const response = await route.fetch()
    const json = await response.json()
    await route.fulfill({ response, json: { ...json, notes: change(json.notes) } })
  })
}

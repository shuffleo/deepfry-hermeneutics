import { expect, type Locator, type Page, type TestInfo } from "@playwright/test"
import type { Note } from "../../src/model/types"
import type { DeviceName } from "../devices"

export const deviceOf = (info: TestInfo) => info.project.name as DeviceName | "touch-throttled"
export const isPhone = (info: TestInfo) => deviceOf(info) === "iphone-16"
// Each test on CI's software WebKit costs about half a minute, and the iPhone and the iPad run WebKit too, so a check
// that reads the same at every desktop size skips desktop WebKit.
export const WEBKIT_DUPLICATE = "the iPhone and the iPad cover this on WebKit"

export type TabName = "Color" | "Decay" | "Contrast" | "Counts" | "Logs"

// The panel's parts wherever the arrangement puts them: the panel card when split, the raised sheet otherwise. The
// peek holds only the header and the key that raises the sheet.
export function panel(page: Page) {
  const shown = page.locator('[data-part="panel-card"], [data-part="panel-sheet"]')
  return {
    card: page.locator('[data-part="panel-card"]'),
    peek: page.locator('[data-part="sheet-peek"]'),
    sheet: page.locator('[data-part="panel-sheet"]'),
    raise: page.getByRole("button", { name: "Show the analysis" }),
    close: page.locator('[data-part="panel-sheet"]').getByRole("button", { name: "Close" }),
    tabs: shown.getByRole("tablist", { name: "Measures" }),
    tab: (name: TabName) => shown.getByRole("tab", { name, exact: true }),
    tabPanel: shown.getByRole("tabpanel"),
    readout: (id: string) => shown.locator(`[data-part="readout"][data-metric="${id}"]`),
    chart: shown.locator('[data-part="chart"]'),
    findings: shown.getByRole("list", { name: "Findings" }),
    finding: (id: string) => shown.locator(`[data-part="finding"][data-row="${id}"]`),
    currentFindings: shown.locator('[data-part="finding"][aria-current="true"]'),
    logRow: (round: number) => shown.locator(`[data-part="log-row"][data-row="${round}"]`),
    boxes: page.locator('[data-part="boxes"]'),
  }
}

// Raises the sheet in the sheet arrangement; the split arrangement shows the panel already.
export async function showPanel(page: Page) {
  const p = panel(page)
  const layout = page.locator("[data-layout]")
  await expect(layout).toBeVisible()
  if ((await layout.getAttribute("data-layout")) !== "sheet" || (await p.sheet.isVisible())) return
  await p.raise.click()
  await p.sheet.waitFor()
}

// The toolbar key by its label, wherever the arrangement puts it.
export const key = (page: Page, name: "Loupe" | "Bbox" | "About" | "Play" | "Developer mode"): Locator =>
  page.getByRole("button", { name, exact: true })

// The page wheel, which names the frame on screen now that the LCD is gone.
export const wheel = (page: Page) => page.getByRole("slider", { name: "Frames" })

export async function expectFrame(page: Page, r: number, options: { timeout?: number; message?: string } = {}) {
  await expect(wheel(page), options.message).toHaveAttribute("aria-valuenow", String(r), { timeout: options.timeout })
}

// The kit hover card that is open, wherever ui-sdk renders it.
export const openCard = (page: Page) => page.locator("[data-hover-card]:visible")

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

// The inspector's parts, from before the panel replaced it.
export function inspector(page: Page) {
  const region = page.getByRole("region", { name: "Inspector" })
  return {
    region,
    tab: (name: "Notes" | "Stats") => region.getByRole("tab", { name }),
    noteRow: (id: string) => page.locator(`[data-part="note-row"][data-note="${id}"]`),
    currentNote: () => page.locator('[data-part="note-row"][aria-current="true"]'),
    statRow: (label: string) => page.locator(`[data-part="stat-row"][data-label="${label}"]`),
    card: page.locator('[data-part="phone-card"]'),
    sheet: page.locator('[data-part="vaul-sheet"]'),
    drawer: page.locator('[data-part="list-drawer"]'),
    boxes: page.locator('[data-part="boxes"]'),
  }
}

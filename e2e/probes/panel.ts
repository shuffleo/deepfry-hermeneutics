import type { Page, TestInfo } from "@playwright/test"
import type { DeviceName } from "../devices"

export const deviceOf = (info: TestInfo) => info.project.name.split(":")[0] as DeviceName | "touch-throttled"
export const isPhone = (info: TestInfo) => deviceOf(info) === "iphone-16"
// Each test on CI's software WebKit costs about half a minute, and the iPhone and the iPad run WebKit too, so a check
// that reads the same at every desktop size skips desktop WebKit.
export const WEBKIT_DUPLICATE = "the iPhone and the iPad cover this on WebKit"

// The inspector's parts, wherever the layout puts them: the panel on desktops and tablets, the card and the sheet on phones.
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

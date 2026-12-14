import { test as base, expect } from "@playwright/test"
import type { MediaMode } from "../src/model/types"
import type { Settings } from "../src/settings/registry"
import { DEVMODE_KEY, SETTINGS_KEY } from "../src/settings/storage"

export const VIEWS = { image: "hk.nano-banana-pro", video: "test.synthetic" } as const satisfies Record<MediaMode, string>

type Open = (query?: Record<string, string>) => Promise<void>
type SeedSettings = (values: Partial<Settings>, options?: { devmode?: boolean; tools?: boolean; intro?: boolean; query?: Record<string, string> }) => Promise<void>

export const test = base.extend<{ media: MediaMode; open: Open; openIntro: Open; settings: SeedSettings; consoleClean: void }>({
  media: ["image", { option: true }],

  // The editor, past the intro as if "Skip intro" had been pressed at once.
  open: async ({ page, media }, use) => {
    await use(async (query = {}) => {
      await page.goto(`/?${new URLSearchParams({ v: VIEWS[media], intro: "skip", ...query })}`)
    })
  },

  // The root URL as a visitor opens it, intro first.
  openIntro: async ({ page, media }, use) => {
    await use(async (query = {}) => {
      await page.goto(`/?${new URLSearchParams({ v: VIEWS[media], ...query })}`)
    })
  },

  // Seeds saved settings before the first load only, so reloads see what the page itself saved.
  settings: async ({ page, open, openIntro }, use) => {
    await use(async (values, { devmode = true, tools = devmode, intro = false, query = {} } = {}) => {
      await page.addInitScript(
        ({ settingsKey, devKey, file, tools }) => {
          if (sessionStorage.getItem("hk-maxxing:e2e-seeded")) return
          sessionStorage.setItem("hk-maxxing:e2e-seeded", "1")
          localStorage.setItem(settingsKey, JSON.stringify(file))
          if (tools) localStorage.setItem(devKey, "on")
        },
        { settingsKey: SETTINGS_KEY, devKey: DEVMODE_KEY, file: { schema: 1, values }, tools },
      )
      await (intro ? openIntro : open)({ ...(devmode ? { devmode: "true" } : {}), ...query })
    })
  },

  consoleClean: [
    async ({ page, browserName }, use) => {
      const errors: string[] = []
      page.on("pageerror", (e) => errors.push(e.message))
      page.on("console", (m) => {
        if (m.type() !== "error") return
        // Playwright's Linux WebKit refuses some video Blob URLs and says so; the engine then loads the clip from its
        // address, and the probe page records the refusal.
        if (browserName === "webkit" && m.text() === "Failed to load resource" && m.location().url.startsWith("blob:")) return
        errors.push(m.text())
      })
      await use()
      expect(errors, "console errors").toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

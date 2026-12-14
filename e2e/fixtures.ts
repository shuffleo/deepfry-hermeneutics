import { test as base, expect, type Page } from "@playwright/test"
import type { Settings } from "../src/settings/registry"
import { DEVMODE_KEY, SETTINGS_KEY } from "../src/settings/storage"

export const VIEW = "hk.nano-banana-pro"

type Open = (query?: Record<string, string>) => Promise<void>
type SeedSettings = (values: Partial<Settings>, options?: { devmode?: boolean; tools?: boolean; intro?: boolean; query?: Record<string, string> }) => Promise<void>

// The site shows stills only: nothing makes a sound or a video, and nothing asks for clip or audio files.
const MEDIA_REQUEST = /\/clips\/|\/audio\/|\.(mp4|webm|m4a)([?#]|$)/
const SPY = "hk-maxxing:media-spy"

export const test = base.extend<{ open: Open; openIntro: Open; settings: SeedSettings; consoleClean: void; imagesOnly: void }>({
  // The editor, past the intro as if "Skip intro" had been pressed at once.
  open: async ({ page }, use) => {
    await use(async (query = {}) => {
      await page.goto(`/?${new URLSearchParams({ v: VIEW, intro: "skip", ...query })}`)
    })
  },

  // The root URL as a visitor opens it, intro first.
  openIntro: async ({ page }, use) => {
    await use(async (query = {}) => {
      await page.goto(`/?${new URLSearchParams({ v: VIEW, ...query })}`)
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
    async ({ page }, use) => {
      const errors: string[] = []
      page.on("pageerror", (e) => errors.push(e.message))
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text())
      })
      await use()
      expect(errors, "console errors").toEqual([])
    },
    { auto: true },
  ],

  // Every page of every test: an init script reports each AudioContext, <video> and <audio> made, on the console so
  // the report outlives a reload, and every request for clip or audio files is recorded.
  imagesOnly: [
    async ({ page }, use) => {
      const made: string[] = []
      const requested: string[] = []
      page.on("console", (m) => {
        if (m.type() === "debug" && m.text().startsWith(`${SPY} `)) made.push(m.text().slice(SPY.length + 1))
      })
      page.on("request", (r) => {
        if (MEDIA_REQUEST.test(new URL(r.url()).pathname)) requested.push(r.url())
      })
      await page.addInitScript(spyOnMedia, SPY)
      await use()
      expect(made, "AudioContext, <video> or <audio> created").toEqual([])
      expect(requested, "clip or audio files requested").toEqual([])
    },
    { auto: true },
  ],
})

function spyOnMedia(spy: string) {
  const report = (what: string) => console.debug(`${spy} ${what}`)
  for (const name of ["AudioContext", "webkitAudioContext", "OfflineAudioContext"] as const) {
    const Ctor = (window as unknown as Record<string, (new (...args: unknown[]) => object) | undefined>)[name]
    if (!Ctor) continue
    ;(window as unknown as Record<string, unknown>)[name] = new Proxy(Ctor, {
      construct(target, args, newTarget) {
        report(name)
        return Reflect.construct(target, args, newTarget)
      },
    })
  }
  const create = Document.prototype.createElement
  Document.prototype.createElement = function (this: Document, tag: string, options?: ElementCreationOptions) {
    const el = create.call(this, tag, options)
    if (el instanceof HTMLMediaElement) report(`<${el.localName}>`)
    return el
  } as typeof Document.prototype.createElement
  // Markup parsed from HTML strings skips createElement.
  new MutationObserver((records) => {
    for (const r of records) {
      for (const node of r.addedNodes) {
        if (node instanceof HTMLMediaElement) report(`<${node.localName}> in markup`)
        else if (node instanceof Element) node.querySelectorAll("video, audio").forEach((el) => report(`<${el.localName}> in markup`))
      }
    }
  }).observe(document, { childList: true, subtree: true })
}

// No mute key, sound or volume control, and no level meter: the transport's only bar graph was the audio meter.
export async function expectNoSoundControls(page: Page) {
  await expect(page.getByRole("button", { name: /mute|sound|volume|audio/i })).toHaveCount(0)
  await expect(page.getByRole("switch", { name: /mute|sound|volume|audio/i })).toHaveCount(0)
  await expect(page.getByRole("slider", { name: /volume|gain|audio/i })).toHaveCount(0)
  await expect(page.getByRole("img", { name: /audio|level/i })).toHaveCount(0)
  await expect(page.getByRole("meter")).toHaveCount(0)
  await expect(page.locator('[data-part="meter"], [data-part="transport"] [data-kit="bar-graph"]')).toHaveCount(0)
}

export { expect }

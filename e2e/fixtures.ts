import { test as base, expect, type Page } from "@playwright/test"
import type { DemoSettings } from "../src/demo/settings"
import type { Settings } from "../src/settings/registry"
import { DEMO_SETTINGS_KEY, DEVMODE_KEY, SETTINGS_KEY } from "../src/settings/storage"

export const VIEW = "hk.nano-banana-pro"

type Open = (query?: Record<string, string>) => Promise<void>
type SeedSettings = (values: Partial<Settings>, options?: { devmode?: boolean; tools?: boolean; intro?: boolean; query?: Record<string, string> }) => Promise<void>
export type DemoPage = "/demo/" | "/demo/reel/" | "/demo/outro/"
type OpenDemo = (path?: DemoPage, seed?: { demo?: Partial<DemoSettings>; settings?: Partial<Settings> }) => Promise<void>

// The demo a profile's own pointer would use: the strip under a hovering mouse, the reel under a finger.
export function demoPageFor(info: { project: { use: { hasTouch?: boolean } } }): DemoPage {
  return info.project.use.hasTouch ? "/demo/reel/" : "/demo/"
}

// The site shows stills only: no video, no ambient audio, and no request for clip or audio files. Its only sounds are
// short synthesized clicks for direct interaction and deliberate frame playback.
const MEDIA_REQUEST = /\/clips\/|\/audio\/|\.(mp4|webm|m4a)([?#]|$)/
const SPY = "hk-maxxing:media-spy"
// About a browser's transient activation. Software WebKit draws a few frames a second, so a drum a key sent turning
// ticks for a while after the key.
const SOUND_AFTER_INPUT_MS = 5000
// The kit's longest voice lasts under 0.3 s.
const SOUND_MAX_S = 1

export const test = base.extend<{ open: Open; openIntro: Open; settings: SeedSettings; demo: OpenDemo; consoleClean: void; imagesOnly: void; notesEnabled: boolean; bboxEnabled: boolean; seedAnalysis: void }>({
  notesEnabled: [false, { option: true }],
  bboxEnabled: [false, { option: true }],
  seedAnalysis: [
    async ({ page, notesEnabled, bboxEnabled }, use) => {
      if (notesEnabled || bboxEnabled) await page.addInitScript(({ key, values }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ schema: 1, values }))
      }, { key: SETTINGS_KEY, values: { "panel.notes": notesEnabled, "bbox.enabled": bboxEnabled } })
      await use()
    },
    { auto: true },
  ],
  // The editor, past the intro as if "Skip intro" had been pressed at once.
  open: async ({ page, notesEnabled, bboxEnabled }, use) => {
    await use(async (query = {}) => {
      await page.goto(`/?${new URLSearchParams({ v: VIEW, intro: "skip", ...(notesEnabled || bboxEnabled ? { devmode: "true" } : {}), ...query })}`)
    })
  },

  // The root URL as a visitor opens it, intro first.
  openIntro: async ({ page }, use) => {
    await use(async (query = {}) => {
      await page.goto(`/?${new URLSearchParams({ v: VIEW, ...query })}`)
    })
  },

  // Seeds saved settings before the first load only, so reloads see what the page itself saved.
  settings: async ({ page, open, openIntro, notesEnabled, bboxEnabled }, use) => {
    await use(async (values, { devmode = true, tools = devmode, intro = false, query = {} } = {}) => {
      await page.addInitScript(
        ({ settingsKey, devKey, file, tools }) => {
          if (sessionStorage.getItem("hk-maxxing:e2e-seeded")) return
          sessionStorage.setItem("hk-maxxing:e2e-seeded", "1")
          localStorage.setItem(settingsKey, JSON.stringify(file))
          if (tools) localStorage.setItem(devKey, "on")
        },
        { settingsKey: SETTINGS_KEY, devKey: DEVMODE_KEY, file: { schema: 1, values: {
          ...(notesEnabled || bboxEnabled ? { "panel.notes": notesEnabled, "bbox.enabled": bboxEnabled } : {}), ...values,
        } }, tools },
      )
      await (intro ? openIntro : open)({ ...(devmode ? { devmode: "true" } : {}), ...query })
    })
  },

  // TL7: a demo timeline page. Seeded rows need ?devmode=true to load, and the demo's pane then starts closed.
  demo: async ({ page }, use) => {
    await use(async (path = "/demo/", { demo, settings } = {}) => {
      const seeded = !!(demo || settings)
      if (seeded) {
        await page.addInitScript(
          ({ demoKey, settingsKey, demo, settings }) => {
            if (sessionStorage.getItem("hk-maxxing:e2e-seeded")) return
            sessionStorage.setItem("hk-maxxing:e2e-seeded", "1")
            localStorage.setItem(demoKey, JSON.stringify({ schema: 1, values: demo }))
            localStorage.setItem(settingsKey, JSON.stringify({ schema: 1, values: settings }))
          },
          { demoKey: DEMO_SETTINGS_KEY, settingsKey: SETTINGS_KEY, demo: demo ?? {}, settings: { "dev.paneOpen": false, ...settings } },
        )
      }
      await page.goto(`${path}?${new URLSearchParams({ v: VIEW, ...(seeded ? { devmode: "true" } : {}) })}`)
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

  // Every page of every test: an init script reports each <video> and <audio> made, and each sound that is not a
  // short blip after a deliberate input, on the console so the report outlives a reload, and every request for clip
  // or audio files is recorded.
  imagesOnly: [
    async ({ page }, use) => {
      const found: string[] = []
      const requested: string[] = []
      page.on("console", (m) => {
        if (m.type() === "debug" && m.text().startsWith(`${SPY} `)) found.push(m.text().slice(SPY.length + 1))
      })
      page.on("request", (r) => {
        if (MEDIA_REQUEST.test(new URL(r.url()).pathname)) requested.push(r.url())
      })
      await page.addInitScript(spyOnMedia, { spy: SPY, afterInputMs: SOUND_AFTER_INPUT_MS, maxS: SOUND_MAX_S })
      await use()
      expect(found, "<video>, <audio>, or a sound no deliberate input started").toEqual([])
      expect(requested, "clip or audio files requested").toEqual([])
    },
    { auto: true },
  ],
})

function spyOnMedia({ spy, afterInputMs, maxS }: { spy: string; afterInputMs: number; maxS: number }) {
  const report = (what: string) => console.debug(`${spy} ${what}`)
  // The visitor's own presses, keys, drags and scrolls, and the pointers and keys they hold down. A hover is not
  // deliberate, and events a script dispatches are untrusted, except touches: Playwright has no long press or flick on
  // touch, so the probes dispatch those as a finger would, and nothing in the site makes a touch of its own.
  let input = -Infinity
  const held = new Set<string>()
  const felt = (e: Event) => {
    const p = e as PointerEvent
    if (!e.isTrusted && !e.type.startsWith("touch") && p.pointerType !== "touch") return
    if (e.type === "pointermove" && p.buttons === 0) return
    input = performance.now()
    if (e.type === "pointerdown") held.add(`pointer ${p.pointerId}`)
    else if (e.type === "pointerup" || e.type === "pointercancel") held.delete(`pointer ${p.pointerId}`)
    else if (e.type === "keydown") held.add((e as KeyboardEvent).code)
    else if (e.type === "keyup") held.delete((e as KeyboardEvent).code)
  }
  for (const type of ["pointerdown", "pointerup", "pointercancel", "pointermove", "touchstart", "touchmove", "touchend", "click", "keydown", "keyup", "wheel"])
    addEventListener(type, felt, { capture: true, passive: true })
  for (const name of ["AudioContext", "webkitAudioContext"] as const) {
    const Ctor = (window as unknown as Record<string, (new (...args: unknown[]) => object) | undefined>)[name]
    if (!Ctor) continue
    ;(window as unknown as Record<string, unknown>)[name] = new Proxy(Ctor, {
      construct(target, args, newTarget) {
        if (input === -Infinity) report(`${name} made before any input`)
        return Reflect.construct(target, args, newTarget)
      },
    })
  }
  // Every sound starts a source node, and the kit schedules each one's stop as it starts it. soundsStarted() reads the
  // milliseconds from the last input to each start.
  const started: number[] = []
  ;(window as unknown as { __hkSounds: number[] }).__hkSounds = started
  const Source = window.AudioScheduledSourceNode
  if (Source) {
    const unstopped = new Set<AudioScheduledSourceNode>()
    const from = new WeakMap<AudioScheduledSourceNode, number>()
    for (const proto of [Source.prototype, window.AudioBufferSourceNode?.prototype]) {
      if (!proto || !Object.hasOwn(proto, "start")) continue
      const start = proto.start as (this: AudioScheduledSourceNode, ...args: number[]) => void
      proto.start = function (this: AudioScheduledSourceNode, ...args: number[]) {
        const since = held.size ? 0 : performance.now() - input
        started.push(since)
        if (since > afterInputMs) {
          const transport = window.__hkEngine?.position().tag
          const frameClicks = input !== -Infinity && (transport === "playing" || transport === "shuttling")
          if (!frameClicks) report(input === -Infinity ? "a sound before any input" : `a sound ${Math.round(since)} ms after the last input`)
        }
        from.set(this, Math.max(args[0] ?? 0, this.context.currentTime))
        unstopped.add(this)
        queueMicrotask(() => {
          if (unstopped.delete(this)) report("a sound started with no stop")
        })
        return start.apply(this, args)
      }
    }
    const stop = Source.prototype.stop
    Source.prototype.stop = function (this: AudioScheduledSourceNode, when?: number) {
      if (unstopped.delete(this)) {
        const s = Math.max(when ?? 0, this.context.currentTime) - from.get(this)!
        if (s > maxS) report(`a sound of ${s.toFixed(2)} s`)
      }
      return stop.call(this, when)
    }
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

// TR1: Space plays and pauses. A focused key keeps its own Space, so nothing is left focused first.
export async function pressSpace(page: Page) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press("Space")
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

// The kit sounds the page has started since it loaded, each as the milliseconds from the deliberate input before it.
export function soundsStarted(page: Page) {
  return page.evaluate(() => (window as unknown as { __hkSounds?: number[] }).__hkSounds ?? [])
}

export { expect }

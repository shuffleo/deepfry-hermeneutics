import path from "node:path"
import type { Page } from "@playwright/test"
import { typingSchedule } from "../src/motion/typing"
import { DEFAULTS } from "../src/settings/file"
import { readChunkReport } from "../vite-plugins/chunk-report"
import { expect, test, VIEWS } from "./fixtures"
import { manifestOf } from "./probes/engine"
import {
  advance,
  colorsOf,
  contrast,
  ENDS,
  expectEditorOnFrame01,
  imageName,
  intro,
  introProjects,
  motionEngines,
  pad,
  press,
  recordIntro,
  sampleMotion,
} from "./probes/intro"
import { PERF_PROJECTS } from "./probes/perf"

const ROOT = path.resolve(import.meta.dirname, "..")

const IN2 = {
  cps: DEFAULTS["intro.typeCps"],
  jitter: DEFAULTS["intro.typeJitter"],
  punctMs: DEFAULTS["intro.typePunctMs"],
  seed: DEFAULTS["intro.typeSeed"],
}
// One frame of Playwright's clock, which runs requestAnimationFrame every 16 ms.
const FRAME_MS = 16
const T0 = new Date("2026-12-14T00:00:00Z")

// The page's clock stands still from the first script on, so GSAP sees only the frames the test steps through.
async function pausedClock(page: Page) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
}

const stepOf = (page: Page) => intro(page).root.getAttribute("data-step")

// One sample per frame of the page's clock until the prompt has typed out: the clock, how many characters show, and
// the composer's height.
async function typeOut(page: Page) {
  const samples: { now: number; shown: number; h: number; step: string }[] = []
  for (let t = 0; t < 30_000; t += FRAME_MS) {
    const s = await page.evaluate(() => {
      const composer = document.querySelector('[data-part="composer"]')!
      const chars = [...composer.querySelectorAll<HTMLElement>(".intro-char")]
      return {
        now: performance.now(),
        shown: chars.filter((c) => c.style.visibility === "visible").length,
        h: composer.getBoundingClientRect().height,
        step: document.querySelector<HTMLElement>('[data-part="intro"]')!.dataset.step ?? "",
      }
    })
    samples.push(s)
    if (s.step !== "typing") return samples
    await page.clock.runFor(FRAME_MS)
  }
  throw new Error("the prompt never typed out")
}

test.describe("@intro", () => {
  test.beforeEach(introProjects)

  test("types the seed prompt on IN2's schedule, the composer's height held, and never sends on its own", async ({ page, openIntro, media }) => {
    const prompt = (await manifestOf(page, VIEWS[media])).frames[0]!.F_Prompt
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    await expect(ui.chars.first()).toBeAttached()

    // A screen reader gets the whole prompt before the first character shows.
    expect(await ui.chars.evaluateAll((cs) => cs.filter((c) => (c as HTMLElement).style.visibility === "visible").length)).toBe(0)
    expect(await ui.prompt.ariaSnapshot()).toContain(prompt)

    const samples = await typeOut(page)
    const keys = Array.from(prompt)
    const visible = keys.filter((c) => !/\s/.test(c))
    await expect(ui.chars).toHaveCount(visible.length)

    // Each character's first frame on screen, against its time in the schedule; both count from the first character.
    const shownAt = visible.map((_, k) => samples.find((s) => s.shown > k)!.now)
    expect(shownAt.every((t, k) => k === 0 || t >= shownAt[k - 1]!), "in order").toBe(true)
    const gaps = typingSchedule(prompt, IN2)
    let at = 0
    const due: number[] = []
    keys.forEach((c, i) => {
      at += gaps[i]!
      if (!/\s/.test(c)) due.push(at)
    })
    shownAt.forEach((t, k) => {
      expect(Math.abs(t - shownAt[0]! - (due[k]! - due[0]!)), `character ${k + 1}, "${visible[k]}"`).toBeLessThanOrEqual(FRAME_MS)
    })

    // From the registry alone: every keystroke after the first at 1000 / cps, jittered, plus each punctuation pause.
    const base = 1000 / IN2.cps
    const pauses = keys.slice(0, -1).filter((c) => /[.,!?;:。，、！？；：…]/.test(c)).length
    const span = shownAt.at(-1)! - shownAt[0]!
    const full = keys.length * base + pauses * IN2.punctMs
    expect(span).toBeGreaterThanOrEqual(full - base * (1 + IN2.jitter) - FRAME_MS)
    expect(span).toBeLessThanOrEqual(full - base * (1 - IN2.jitter) + FRAME_MS)

    expect(new Set(samples.map((s) => s.h)), "the composer's height, first character to last").toEqual(new Set([samples[0]!.h]))

    await page.clock.runFor(5000)
    expect(await stepOf(page)).toBe("ready")
    await expect(ui.root).toHaveAttribute("data-round", "1")
    await expect(ui.reply(1)).toHaveCount(0)
  })

  test("two sends show images 01 and 02, each after its prompt types out, without waiting on Theatre", async ({ page, openIntro, media }, info) => {
    const m = await manifestOf(page, VIEWS[media])
    const theatre = readChunkReport(ROOT).find((c) => c.modules.some((id) => id.includes("@theatre/core")))
    expect(theatre, "a chunk holds @theatre/core").toBeDefined()
    let theatreAsked = false
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route(`**/${theatre!.file}`, async (route) => {
      theatreAsked = true
      await held
      await route.continue().catch(() => {})
    })

    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    for (const r of [1, 2]) {
      const frame = m.frames[r - 1]!
      await expect(ui.root).toHaveAttribute("data-round", String(r))
      await expect(ui.root).toHaveAttribute("data-step", "typing")
      expect(await ui.prompt.ariaSnapshot()).toContain(frame.F_Prompt)

      // Send is inactive while the prompt types.
      await expect(ui.send).toHaveAttribute("aria-disabled", "true")
      await press(ui.send, info, { force: true })
      await page.clock.runFor(200)
      expect(await stepOf(page)).toBe("typing")
      await expect(ui.reply(r)).toHaveCount(0)

      await advance(page, async () => (await stepOf(page)) === "ready")
      await expect(ui.send).not.toHaveAttribute("aria-disabled", "true")
      await press(ui.send, info)
      await expect(ui.live).toHaveText(`Prompt ${r} sent. Image ${pad(r)} is developing.`)
      const image = ui.root.getByRole("img", { name: imageName(frame) })
      await expect(image).toBeVisible()
      await expect(image.locator('[data-layer="mid"]')).toHaveAttribute("src", `/media/${frame.F_Src.mid}`)
      await advance(page, async () => (await ui.reply(r).getAttribute("data-developed")) !== null)

      const width = (await image.boundingBox())!.width
      expect(Math.abs(width - Math.min(0.8 * page.viewportSize()!.width, 400)), "min(80vw, 400px) wide").toBeLessThanOrEqual(1)
    }
    await advance(page, async () => (await ui.root.getAttribute("data-round")) === "3")
    expect(await ui.root.getByRole("img").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))).toEqual([imageName(m.frames[0]!), imageName(m.frames[1]!)])
    expect(theatreAsked, "@theatre/core loads after the first paint").toBe(true)
    release()
  })

  test("Skip intro comes first in the tab order", async ({ page, openIntro }) => {
    await openIntro()
    const ui = intro(page)
    await expect(ui.skip).toBeVisible()
    await page.keyboard.press("Tab")
    await expect(ui.skip).toBeFocused()
  })

  test("under reduced motion the prompt shows whole and the develop is a fade", async ({ page, openIntro, media }, info) => {
    const frame = (await manifestOf(page, VIEWS[media])).frames[0]!
    await page.emulateMedia({ reducedMotion: "reduce" })
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    await expect(ui.root).toHaveAttribute("data-step", "ready")
    await expect(ui.chars).toHaveCount(0)
    await expect(ui.composer.locator('[data-part="prompt-text"]')).toHaveText(frame.F_Prompt)
    await expect(ui.composer.locator('[data-part="prompt-text"]')).toBeVisible()

    await press(ui.send, info)
    const samples: { band: string; bubble: string; mid: number; now: number }[] = []
    await advance(
      page,
      async () => {
        const s = await ui.reply(1).evaluate((reply) => ({
          band: getComputedStyle(reply.querySelector('[data-layer="band"]')!).transform,
          bubble: getComputedStyle(document.querySelector('[data-part="turn"][data-round="1"] [data-part="bubble"]')!).transform,
          mid: Number(getComputedStyle(reply.querySelector('[data-layer="mid"]')!).opacity),
          now: performance.now(),
          developed: reply.hasAttribute("data-developed"),
        }))
        samples.push(s)
        return s.developed
      },
      { stepMs: FRAME_MS },
    )
    const still = new Set(["none", "matrix(1, 0, 0, 1, 0, 0)"])
    expect(samples.filter((s) => !still.has(s.band) || !still.has(s.bubble)), "nothing moves").toEqual([])
    const from = samples.findLast((s) => s.mid === 0)!.now
    const to = samples.find((s) => s.mid === 1)!.now
    expect(to - from, "the fade takes a11y.reducedFadeMs").toBeLessThanOrEqual(DEFAULTS["a11y.reducedFadeMs"] + 2 * FRAME_MS)
    expect(to - from).toBeGreaterThanOrEqual(DEFAULTS["a11y.reducedFadeMs"] - 2 * FRAME_MS)
  })

  for (const scheme of ["light", "dark"] as const) {
    test(`LK9 and IN10 in the ${scheme} scheme: the intro's chrome, and Skip intro bottom right, clear of Send, at 4.5:1`, async ({ page, openIntro }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await openIntro()
      const ui = intro(page)
      await expect(ui.root).toHaveAttribute("data-scheme", scheme)
      const chrome = await page.evaluate(() => ({
        scheme: getComputedStyle(document.documentElement).colorScheme,
        themeColor: document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content ?? null,
        page: getComputedStyle(document.documentElement).backgroundColor,
        surface: getComputedStyle(document.querySelector('[data-part="intro"] > [data-part="surface"]')!).backgroundColor,
      }))
      expect(chrome.scheme).toBe(scheme)
      expect(chrome.themeColor).toBe(chrome.surface)
      expect(chrome.page).toBe(chrome.surface)

      const portrait = page.viewportSize()!
      for (const size of [portrait, { width: portrait.height, height: portrait.width }]) {
        await page.setViewportSize(size)
        const skip = (await ui.skip.boundingBox())!
        const send = (await ui.send.boundingBox())!
        const at = `${size.width}×${size.height}`
        expect(skip.width, at).toBeGreaterThanOrEqual(40)
        expect(skip.height, at).toBeGreaterThanOrEqual(40)
        expect(size.width - (skip.x + skip.width), `${at}: off the right edge`).toBeLessThanOrEqual(32)
        expect(size.height - (skip.y + skip.height), `${at}: off the bottom`).toBeLessThanOrEqual(48)
        expect(skip.x + skip.width > size.width / 2 && skip.y > size.height / 2, `${at}: bottom right`).toBe(true)
        const apart = skip.x >= send.x + send.width || send.x >= skip.x + skip.width || skip.y >= send.y + send.height || send.y >= skip.y + skip.height
        expect(apart, `${at}: clear of Send`).toBe(true)
      }
      const { fg, bg } = await colorsOf(ui.skip)
      expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
    })
  }
})

test.describe("@intro motion", () => {
  test.beforeEach(motionEngines)

  test("the breath and the develop animate no box-shadow and no filter", async ({ page, openIntro }, info) => {
    await openIntro()
    const ui = intro(page)
    await expect(ui.root).toHaveAttribute("data-step", "ready", ENDS)
    for (const moment of ["breath", "develop"] as const) {
      if (moment === "develop") {
        await press(ui.send, info)
        await expect(ui.reply(1)).toHaveAttribute("data-revealing", "", ENDS)
      }
      const motion = await sampleMotion(page)
      expect(motion.animated, moment).not.toContain("boxShadow")
      expect(motion.animated, moment).not.toContain("filter")
      expect(motion.changed.boxShadow, `${moment}: box-shadow changes`).toBe(0)
      expect(motion.changed.filter, `${moment}: filter changes`).toBe(0)
      expect(motion.changed.transform + motion.changed.opacity, `${moment}: something moves`).toBeGreaterThan(0)
    }
  })
})

// The landing depends on the media tier, so these run on both.
test.describe("@intro skip", () => {
  test.beforeEach(({ browserName }, info) => {
    info.slow(browserName === "webkit", "WebKit draws the intro's blurred layers in software here, many times their length")
  })

  for (const [how, when] of [
    ["Skip intro", "typing"],
    ["Esc", "typing"],
    ["Skip intro", "a develop"],
    ["Esc", "a develop"],
  ] as const) {
    test(`${how} during ${when} lands on frame 01 in the editor`, async ({ page, openIntro, media }, info) => {
      await pausedClock(page)
      await openIntro()
      const ui = intro(page)
      await expect(ui.chars.first()).toBeAttached()
      await page.clock.runFor(300)
      if (when === "typing") expect(await stepOf(page)).toBe("typing")
      else {
        await advance(page, async () => (await stepOf(page)) === "ready")
        await press(ui.send, info)
        await advance(page, async () => (await ui.reply(1).getAttribute("data-revealing")) !== null, { stepMs: FRAME_MS })
        expect(await ui.reply(1).getAttribute("data-developed")).toBeNull()
      }
      if (how === "Esc") await page.keyboard.press("Escape")
      else await press(ui.skip, info)
      await page.clock.resume()
      await expect(ui.root).toHaveCount(0, ENDS)
      await expectEditorOnFrame01(page, media)
    })
  }

  test("Skip intro works from the first paint, before the prompt arrives", async ({ page, openIntro, media }, info) => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route("**/media/registry.json", async (route) => {
      await held
      await route.continue()
    })
    await openIntro()
    const ui = intro(page)
    await expect(ui.skip).toBeVisible()
    await expect(ui.chars).toHaveCount(0)
    await press(ui.skip, info)
    release()
    await expect(ui.root).toHaveCount(0, ENDS)
    await expectEditorOnFrame01(page, media)
  })
})

test.describe("@perf", () => {
  test.beforeEach(({ browserName }, info) => {
    const device = info.project.name.split(":")[0]!
    info.skip(!PERF_PROJECTS.includes(device) || browserName !== "chromium", "throttles and long tasks come from Chromium's CDP")
    info.skip(info.project.name.endsWith(":video"), "the intro shows the stills and prompts both media tiers share")
  })

  test("the first character shows within 1.5 s of the first paint at 20 Mbps on desktop, 2.5 s on touch-throttled", async ({ page, openIntro }, info) => {
    const throttled = info.project.name.startsWith("touch-throttled")
    const cdp = await page.context().newCDPSession(page)
    if (throttled) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 100, downloadThroughput: (10e6 / 8) | 0, uploadThroughput: (10e6 / 8) | 0 })
    } else {
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: (20e6 / 8) | 0, uploadThroughput: (20e6 / 8) | 0 })
    }
    const rec = await recordIntro(page)
    await openIntro()
    await expect.poll(async () => (await rec.typed()).length, { timeout: 15_000 }).toBeGreaterThan(0)
    const paint = await rec.paint()
    const first = (await rec.typed())[0]!.t
    expect(paint).not.toBeNull()
    expect(first - paint!, "first character after the first paint").toBeLessThanOrEqual(throttled ? 2500 : 1500)
  })

  test("no long task over 50 ms during a develop on desktop", async ({ page, openIntro }, info) => {
    test.skip(info.project.name.startsWith("touch-throttled"), "the budget is for desktop")
    await page.addInitScript(() => {
      const w = window as unknown as { __longTasks: { start: number; end: number }[] }
      w.__longTasks = []
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) w.__longTasks.push({ start: e.startTime, end: e.startTime + e.duration })
      }).observe({ type: "longtask", buffered: true })
    })
    const rec = await recordIntro(page)
    await openIntro()
    const ui = intro(page)
    await expect(ui.root).toHaveAttribute("data-step", "ready", ENDS)
    await press(ui.send, info)
    await expect(ui.reply(1)).toHaveAttribute("data-developed", "", ENDS)
    const steps = await rec.steps()
    const start = steps.find((s) => s.step === "developing")!.t
    const end = steps.find((s) => s.t > start && s.step !== "developing")!.t
    const tasks = await page.evaluate(() => (window as unknown as { __longTasks: { start: number; end: number }[] }).__longTasks)
    expect(tasks.filter((t) => t.end > start && t.start < end && t.end - t.start > 50)).toEqual([])
  })
})

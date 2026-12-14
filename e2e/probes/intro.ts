import { expect, type Locator, type Page, type TestInfo } from "@playwright/test"
import { buildTimeline, frameNumber } from "../../src/model/timeline"
import { ms, type Frame, type MediaMode } from "../../src/model/types"
import { VIEWS } from "../fixtures"
import { engine, manifestOf } from "./engine"

type Typed = { i: number; t: number; h: number }
type StepAt = { step: string; round: string; t: number }

declare global {
  interface Window {
    __intro?: { typed: Typed[]; steps: StepAt[]; paint: number | null }
  }
}

// The intro's controls, found the way a screen reader finds them.
export function intro(page: Page) {
  const root = page.locator('[data-part="intro"]')
  return {
    root,
    prompt: page.getByRole("textbox", { name: "Prompt" }),
    send: page.getByRole("button", { name: "Send message" }),
    skip: page.getByRole("button", { name: "Skip intro" }),
    live: root.getByRole("status"),
    composer: root.locator('[data-part="composer"]'),
    glow: root.locator('[data-part="glow"]'),
    chars: root.locator('[data-part="composer"] .intro-char'),
    reply: (round: number) => root.locator(`[data-part="reply"][data-round="${round}"]`),
  }
}

// As a beforeEach. The intro shows stills and prompts that both media tiers share, so its specs run on the image
// projects; the ones that land in the editor run on both. WebKit draws the blurred glow and develop in software on
// CI, about a frame a second (pr-16's evidence), so a spec that waits on them in real time gets triple the time.
export function introProjects({ browserName }: { browserName: string }, info: TestInfo) {
  info.skip(info.project.name.endsWith(":video"), "the intro shows the stills and prompts both media tiers share")
  info.slow(browserName === "webkit", "WebKit draws the intro's blurred layers in software here, many times their length")
}

// For specs that read motion frame by frame in real time. WebKit draws it about once a second on CI, too seldom to
// read a motion by; Chromium and Firefox run them.
export function motionEngines({ browserName }: { browserName: string }, info: TestInfo) {
  introProjects({ browserName }, info)
  info.skip(browserName === "webkit", "WebKit draws the intro's motion in software here, about a frame a second")
}

// A crossfade or a develop has to end where WebKit draws it slowly, but not on time; @perf times them in Chromium.
export const ENDS = { timeout: 30_000 }

// Steps the paused clock a frame at a time until `done` holds, so GSAP sees 16 ms frames whatever the renderer's pace.
// Image decodes and fetches run in real time meanwhile.
export async function advance(page: Page, done: () => Promise<boolean>, { stepMs = 48, maxMs = 30_000 } = {}) {
  for (let t = 0; t < maxMs; t += stepMs) {
    if (await done()) return
    await page.clock.runFor(stepMs)
  }
  throw new Error(`still waiting after ${maxMs} ms on the page's clock`)
}

// A click with a mouse, a tap on touch profiles.
export async function press(target: Locator, info: TestInfo, options: { force?: boolean } = {}) {
  if (info.project.use.hasTouch) await target.tap(options)
  else await target.click(options)
}

export const pad = (n: number) => String(n).padStart(2, "0")
export const imageName = (frame: Frame) => frame.F_Alt ?? `Image ${pad(frame.F_Round)}`

// Records, from before the first paint, each typed character as it turns visible (at the page's clock, with the
// composer's height then), each change of step or round, and the first paint.
export async function recordIntro(page: Page) {
  await page.addInitScript(() => {
    const rec: NonNullable<Window["__intro"]> = { typed: [], steps: [], paint: null }
    window.__intro = rec
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (e.name === "first-paint" || e.name === "first-contentful-paint") rec.paint = Math.min(rec.paint ?? Infinity, e.startTime)
    }).observe({ type: "paint", buffered: true })
    const seen = new WeakSet<Element>()
    new MutationObserver((records) => {
      const t = performance.now()
      for (const r of records) {
        const el = r.target as HTMLElement
        if ((r.attributeName === "data-step" || r.attributeName === "data-round") && el.dataset.part === "intro") rec.steps.push({ step: el.dataset.step ?? "", round: el.dataset.round ?? "", t })
        if (r.attributeName !== "style" || !el.classList.contains("intro-char") || seen.has(el) || el.style.visibility !== "visible") continue
        seen.add(el)
        const box = el.closest('[data-part="composer"]')
        rec.typed.push({ i: box ? [...box.querySelectorAll(".intro-char")].indexOf(el) : -1, t, h: box?.getBoundingClientRect().height ?? 0 })
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["style", "data-step", "data-round"] })
  })
  return {
    typed: () => page.evaluate(() => [...window.__intro!.typed]),
    steps: () => page.evaluate(() => [...window.__intro!.steps]),
    paint: () => page.evaluate(() => window.__intro!.paint),
  }
}

// Samples the intro for some frames: which properties its Web Animations animate, and every element whose
// transform, opacity, filter or box-shadow changed between samples.
export async function sampleMotion(page: Page, frames = 20) {
  return page.evaluate(async (frames) => {
    const root = document.querySelector('[data-part="intro"]')!
    const read = () =>
      [root, ...root.querySelectorAll("*")].map((el) => {
        const s = getComputedStyle(el)
        return { transform: s.transform, opacity: s.opacity, filter: s.filter, boxShadow: s.boxShadow }
      })
    const first = read()
    const changed = { transform: 0, opacity: 0, filter: 0, boxShadow: 0 }
    const animated = new Set<string>()
    for (let f = 0; f < frames; f++) {
      await new Promise(requestAnimationFrame)
      for (const a of document.getAnimations()) {
        const effect = a.effect as KeyframeEffect | null
        for (const k of effect?.getKeyframes() ?? []) for (const p of Object.keys(k)) animated.add(p)
      }
      const now = read()
      now.forEach((s, i) => {
        const was = first[i]
        if (!was) return
        for (const p of Object.keys(changed) as (keyof typeof changed)[]) if (s[p] !== was[p]) changed[p]++
      })
    }
    return { animated: [...animated], changed }
  }, frames)
}

export function contrast(fg: string, bg: string) {
  const lum = (c: string) => {
    const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
      const s = Number(v) / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x) as [number, number]
  return (a + 0.05) / (b + 0.05)
}

// The text color of an element and the first opaque background behind it.
export function colorsOf(el: Locator) {
  return el.evaluate((node) => {
    let bg = "rgba(0, 0, 0, 0)"
    for (let n: Element | null = node; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor
      if (c !== "rgba(0, 0, 0, 0)" && c !== "transparent") {
        bg = c
        break
      }
    }
    return { fg: getComputedStyle(node).color, bg }
  })
}

// The editor, with no intro over it, paused on frame 01.
export async function expectEditorOnFrame01(page: Page, media: MediaMode) {
  await expect(page.locator('[data-part="intro"]')).toHaveCount(0)
  await expect(page.locator("[data-layout]")).toBeVisible()
  const e = engine(page)
  await e.ready()
  const tl = buildTimeline((await manifestOf(page, VIEWS[media])).transitions)
  await expect(page.locator('[data-part="lcd"] [data-kit="lcd-lit"]')).toHaveText(frameNumber(tl, ms(0)))
  expect(await e.position()).toMatchObject({ at: 0, tag: "paused" })
}

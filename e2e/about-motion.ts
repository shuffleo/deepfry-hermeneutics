import type { Locator, Page, TestInfo } from "@playwright/test"
import { DEFAULTS } from "../src/settings/file"

export const TITLE = "About HK-Maxxing"

export const aboutKey = (page: Page) => page.getByRole("button", { name: "About" })
export const aboutDialog = (page: Page) => page.getByRole("dialog", { name: TITLE })
export const motionOf = (page: Page) => page.locator('[data-part="about"]').getAttribute("data-motion")

export const touches = (info: TestInfo) => !!info.project.use.hasTouch

// GSAP counts a frame that takes over 500 ms as 33 ms.
const LAG_MS = 500
const LAG_STEP_MS = 33
const gsapStep = (gap: number) => (gap > LAG_MS ? LAG_STEP_MS : gap)

// Where WebKit draws in software, a frame of About's motion over the backdrop's blur takes 0.5 to 1.6 s at the
// iPhone's 3× density, so the motion runs many times its length: on CI's iPhone a 240 ms close took over 5 s and the
// 900 ms scramble 24 s. It has to end there, but not on time; @perf times it in Chromium.
export const ENDS = { timeout: 30_000 }

// For each About spec, as a beforeEach: a conditional test.slow() on a describe that reads a worker fixture triples
// another timeout than the test's, then stops any later test.slow() from counting. About does not depend on the
// media tier, so its specs run on the image projects.
export function aboutProjects({ browserName }: { browserName: string }, info: TestInfo) {
  info.skip(info.project.name.endsWith(":video"), "About does not depend on the media tier")
  info.slow(browserName === "webkit", "WebKit draws About's motion in software here, many times its length")
}

// For the specs that read About's motion frame by frame or land an input mid-motion. WebKit draws it about once a
// second on CI, too seldom to read a motion by, and the 1 s motions they slow it to would each take 30 frames.
export function motionEngines({ browserName }: { browserName: string }, info: TestInfo) {
  aboutProjects({ browserName }, info)
  info.skip(browserName === "webkit", "WebKit draws About's motion in software here, about a frame a second")
}

// A click with a mouse, a tap on touch profiles. `force` skips Playwright's wait for the target to hold still for
// two frames, which a press that has to land mid-motion cannot afford where frames come 300 ms apart.
export async function press(target: Locator, info: TestInfo, options: { force?: boolean } = {}) {
  if (touches(info)) await target.tap(options)
  else await target.click(options)
}

// About's chunk loads when the editor goes idle or the key is hovered or focused. This fetches it the way focus
// does and waits for it, so a test's first press is not also a cold load.
export async function warmAbout(page: Page) {
  await aboutKey(page).focus()
  await page.waitForFunction(() => performance.getEntriesByType("resource").some((e) => /\/About-[\w-]+\.js$/.test(e.name)))
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
}

export type Box = { x: number; y: number; width: number; height: number }

export type Frame = {
  t: number
  mounted: boolean
  motion: string | null
  // The surface: its own opacity, its transform, its layout size and its box on screen.
  opacity: number
  transform: string
  size: [number, number] | null
  surface: Box | null
  // The least opaque of the surface's children: the title, the copy and the close key.
  content: number
  backdrop: number
  scrambling: number
  copy: string
}

export type Input = { type: string; key?: string; t: number }

export type Recording = { frames: Frame[]; writes: Frame[]; inputs: Input[] }

// Reads the dialog once a frame, and again after every style write to its surface, which catches the first and the
// last state GSAP sets however far apart frames come. Logs every input on the page's own clock.
export async function recordFrames(page: Page): Promise<() => Promise<Recording>> {
  await page.evaluate(() => {
    type W = { __about?: { frames: unknown[]; writes: unknown[]; inputs: unknown[]; stop: boolean } }
    const w = window as unknown as W
    w.__about = { frames: [], writes: [], inputs: [], stop: false }
    const rec = w.__about
    for (const type of ["pointerdown", "touchstart", "keydown", "click"]) {
      document.addEventListener(type, (e) => rec.inputs.push({ type, key: (e as KeyboardEvent).key, t: e.timeStamp }), { capture: true })
    }
    const read = (t: number) => {
      const content = document.querySelector<HTMLElement>('[data-part="about"]')
      const surface = content?.querySelector<HTMLElement>('[data-kit="dialog-surface"]')
      const backdrop = document.querySelector<HTMLElement>('[data-part="about-backdrop"]')
      const cs = surface ? getComputedStyle(surface) : null
      const r = surface?.getBoundingClientRect()
      return {
        t,
        mounted: !!content,
        motion: content?.dataset.motion ?? null,
        opacity: cs ? Number(cs.opacity) : 0,
        transform: cs?.transform ?? "none",
        size: surface ? [surface.offsetWidth, surface.offsetHeight] : null,
        surface: r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null,
        content: surface ? Math.min(...[...surface.children].map((c) => Number(getComputedStyle(c).opacity))) : 0,
        backdrop: backdrop ? Number(getComputedStyle(backdrop).opacity) : 0,
        scrambling: content?.querySelectorAll("[data-scrambling]").length ?? 0,
        copy: [...(content?.querySelectorAll('[data-part="scramble-copy"]') ?? [])].map((c) => c.textContent).join("|"),
      }
    }
    const isSurface = (n: Node) => n instanceof HTMLElement && n.matches('[data-part="about"] > [data-kit="dialog-surface"]')
    new MutationObserver((records) => {
      if (!rec.stop && records.some((r) => isSurface(r.target))) rec.writes.push(read(performance.now()))
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["style"] })
    const tick = (t: number) => {
      rec.frames.push(read(t))
      if (!rec.stop) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  return async () =>
    page.evaluate(() => {
      const rec = (window as unknown as { __about: Recording & { stop: boolean } }).__about
      rec.stop = true
      return { frames: rec.frames, writes: rec.writes, inputs: rec.inputs }
    })
}

const IDENTITY = new Set(["none", "matrix(1, 0, 0, 1, 0, 0)"])
export const untransformed = (f: Frame) => IDENTITY.has(f.transform)
export const scaleOf = (f: Frame) => (IDENTITY.has(f.transform) ? 1 : Number(/^matrix\(([^,]+)/.exec(f.transform)?.[1] ?? 1))

// Opened all the way: the surface and its content opaque and untransformed, and the backdrop opaque.
export function isSettledOpen(f: Frame) {
  return f.mounted && f.opacity === 1 && f.content === 1 && untransformed(f) && f.backdrop === 1
}

export async function waitSettledOpen(page: Page) {
  await page.waitForFunction(() => document.querySelector('[data-part="about"]')?.getAttribute("data-motion") === "open")
}

export async function waitScrambled(page: Page) {
  await page.waitForFunction(() => {
    const content = document.querySelector('[data-part="about"]')
    return !!content && content.querySelectorAll("[data-scrambling]").length === 0
  })
}

// The time GSAP counts from one frame to another, and its longest step between two frames.
export function gsapTime(frames: Frame[], from: number, to: number) {
  const span = frames.filter((f) => f.t >= from && f.t <= to)
  return span.slice(1).reduce((sum, f, i) => sum + gsapStep(f.t - span[i].t), 0)
}
export const largestGsapStep = (frames: Frame[]) => frames.slice(1).reduce((most, f, i) => Math.max(most, gsapStep(f.t - frames[i].t)), 0)

export const centre = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

export { DEFAULTS }

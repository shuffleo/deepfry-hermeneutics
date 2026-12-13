import type { Locator, Page, TestInfo } from "@playwright/test"
import { DEFAULTS } from "../src/settings/file"

export const TITLE = "About HK-Maxxing"

export const aboutKey = (page: Page) => page.getByRole("button", { name: "About" })
export const aboutDialog = (page: Page) => page.getByRole("dialog", { name: TITLE })

export const touches = (info: TestInfo) => !!info.project.use.hasTouch

// A click with a mouse, a tap on touch profiles.
export async function press(target: Locator, info: TestInfo, options: { timeout?: number } = {}) {
  if (touches(info)) await target.tap(options)
  else await target.click(options)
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

// Reads the dialog once a frame from now on, and every input event, on the page's own clock.
export async function recordFrames(page: Page) {
  await page.evaluate(() => {
    type W = { __about?: { frames: unknown[]; inputs: unknown[]; stop: boolean } }
    const w = window as unknown as W
    w.__about = { frames: [], inputs: [], stop: false }
    const rec = w.__about
    for (const type of ["pointerdown", "keydown"]) {
      document.addEventListener(type, (e) => rec.inputs.push({ type, key: (e as KeyboardEvent).key, t: e.timeStamp }), { capture: true })
    }
    const tick = (t: number) => {
      const content = document.querySelector<HTMLElement>('[data-part="about"]')
      const surface = content?.querySelector<HTMLElement>('[data-kit="dialog-surface"]')
      const backdrop = document.querySelector<HTMLElement>('[data-part="about-backdrop"]')
      const cs = surface ? getComputedStyle(surface) : null
      const r = surface?.getBoundingClientRect()
      rec.frames.push({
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
      })
      if (!rec.stop) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  return async () =>
    page.evaluate(() => {
      const rec = (window as unknown as { __about: { frames: Frame[]; inputs: Input[]; stop: boolean } }).__about
      rec.stop = true
      return { frames: rec.frames, inputs: rec.inputs }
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

// The largest change in a value between two frames in a row, to tell a retarget from a jump.
export function largestStep(values: number[]) {
  let most = 0
  for (let i = 1; i < values.length; i++) most = Math.max(most, Math.abs(values[i] - values[i - 1]))
  return most
}

export const near = (a: Box, b: Box, tolerance: number) =>
  Math.abs(a.x - b.x) <= tolerance &&
  Math.abs(a.y - b.y) <= tolerance &&
  Math.abs(a.width - b.width) <= tolerance &&
  Math.abs(a.height - b.height) <= tolerance

export const centre = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

export { DEFAULTS }

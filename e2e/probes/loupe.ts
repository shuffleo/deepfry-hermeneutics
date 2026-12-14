import type { Page, TestInfo } from "@playwright/test"
import sharp from "sharp"
import { dhashDistance, toGray, type Gray } from "../../scripts/media/image"
import type { OverlayInfo } from "../../src/engine/probe"
import { expect } from "../fixtures"

export type Box = { x: number; y: number; width: number; height: number }
type Point = { x: number; y: number }

export const loupeKey = (page: Page) => page.getByRole("button", { name: "Loupe" })
export const magnifier = (page: Page) => page.getByRole("application", { name: /^Magnifier at/ })

export const lens = (page: Page) => page.evaluate(() => window.__hkEngine!.overlays().lens)
export const hover = (page: Page) => page.evaluate(() => window.__hkEngine!.overlays().hover)
export type Lens = NonNullable<OverlayInfo["lens"]>

// The image on screen: the stage canvas's box in page pixels.
export const imageBox = async (page: Page): Promise<Box> => (await page.locator('[data-region="stage"] canvas').boundingBox())!
export const onImage = (b: Box, p: Point): Point => ({ x: b.x + p.x * b.width, y: b.y + p.y * b.height })

// Where WebKit draws in software (2 to 5 fps here, about 1 on CI) GSAP counts a frame over 500 ms as 33 ms, so a
// 320 ms scale-in can run for seconds. It has to end there, but not on time; @perf times it in Chromium.
export const ENDS = { timeout: 30_000 }

// Firefox and WebKit report pointers in whole pixels, so a spot set by the pointer is good to a pixel.
export const onePixel = (b: Box) => 1 / Math.min(b.width, b.height)

export const waitShown = (page: Page, at?: Point, eps = 1e-6) =>
  expect
    .poll(async () => {
      const l = await lens(page)
      return l && l.scale === 1 && l.opacity === 1 && (!at || (Math.abs(l.x - at.x) <= eps && Math.abs(l.y - at.y) <= eps))
    }, ENDS)
    .toBe(true)
export const waitHidden = (page: Page) => expect.poll(() => lens(page), ENDS).toBeNull()

// For each loupe spec, as a beforeEach. The loupe is the desktop's, and only the zoom tier depends on the media, so
// the rest runs on the image projects. WebKit gets triple the time for the motions it draws in software.
export function loupeProjects({ browserName }: { browserName: string }, info: TestInfo) {
  info.skip(info.project.name.endsWith(":video"), "the loupe does not depend on the media tier")
  info.skip(!!info.project.use.hasTouch, "the loupe is for fine pointers (LP1)")
  info.slow(browserName === "webkit", "WebKit draws the stage in software here, a few frames a second")
}

// For the specs that land an input mid-motion or read a motion frame by frame. WebKit draws about a frame a second on
// CI, too seldom to land a press halfway through a 320 ms scale-in.
export function motionEngines({ browserName }: { browserName: string }, info: TestInfo) {
  loupeProjects({ browserName }, info)
  info.skip(browserName === "webkit", "WebKit draws the stage in software here, about a frame a second")
}

// The lens's inner disc on screen against the same part of the zoom tier. Within half the radius magnify-3d's glass
// holds the full zoom (exp 35), so the screenshot there is the zoom tier's pixels scaled by the zoom.
export async function lensDistance(page: Page, l: Lens, zoomFile: string, native: { w: number; h: number }): Promise<number> {
  const b = await imageBox(page)
  const c = onImage(b, l)
  const half = Math.floor(0.5 * l.r * b.width * Math.SQRT1_2)
  const shot = await page.screenshot({ clip: { x: c.x - half, y: c.y - half, width: 2 * half, height: 2 * half } })
  const side = (2 * half * native.w) / (b.width * l.zoom)
  const crop = await sharp(zoomFile)
    .extract({ left: Math.round(l.x * native.w - side / 2), top: Math.round(l.y * native.h - side / 2), width: Math.round(side), height: Math.round(side) })
    .toBuffer()
  return dhashDistance(await gray(shot), await gray(crop))
}

async function gray(input: Buffer): Promise<Gray> {
  const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  return toGray(data, info.width, info.height)
}

// rAF timestamps from now until stop(), for dropped frames over a gesture.
export async function recordRaf(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __raf?: number[]; __rafOn?: boolean }
    w.__raf = []
    w.__rafOn = true
    const tick = (t: number) => {
      if (!w.__rafOn) return
      w.__raf!.push(t)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  return async () =>
    page.evaluate(() => {
      const w = window as unknown as { __raf?: number[]; __rafOn?: boolean }
      w.__rafOn = false
      return w.__raf!
    })
}

// Display frames missed between rAF callbacks, as a share of the frames the span should have held at 60 Hz.
export function droppedShare(ts: number[]): number {
  const frame = 1000 / 60
  let missed = 0
  for (let i = 1; i < ts.length; i++) missed += Math.max(0, Math.round((ts[i]! - ts[i - 1]!) / frame) - 1)
  const span = Math.round((ts.at(-1)! - ts[0]!) / frame)
  return span > 0 ? missed / span : 0
}

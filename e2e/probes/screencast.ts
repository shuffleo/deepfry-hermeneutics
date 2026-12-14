import { expect, type Page } from "@playwright/test"
import sharp from "sharp"
import { toGray, type Gray } from "../../scripts/media/image"

export type Rect = { x: number; y: number; width: number; height: number }

// One frame the compositor painted, cropped to a region: its luminance, mean and spread, and the share of pixels
// darker than 24.
export type RegionFrame = { gray: Gray; mean: number; std: number; dark: number }

// The bezel's rim and the glass's inner shadow darken the screen's edge, so the region drops this share each side.
const INSET = 0.08

async function crop(png: Buffer, rect: Rect, cssWidth: number): Promise<RegionFrame> {
  const k = (await sharp(png).metadata()).width! / cssWidth
  const { data, info } = await sharp(png)
    .removeAlpha()
    .extract({
      left: Math.round((rect.x + rect.width * INSET) * k),
      top: Math.round((rect.y + rect.height * INSET) * k),
      width: Math.round(rect.width * (1 - 2 * INSET) * k),
      height: Math.round(rect.height * (1 - 2 * INSET) * k),
    })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const gray = toGray(data, info.width, info.height)
  let sum = 0
  let squares = 0
  let dark = 0
  for (const l of gray.data) {
    sum += l
    squares += l * l
    if (l < 24) dark++
  }
  const n = gray.data.length
  const mean = sum / n
  return { gray, mean, std: Math.sqrt(squares / n - mean * mean), dark: dark / n }
}

// Every frame Chromium's compositor paints while `during` runs, cropped to `rect` in CSS pixels. Chromium only: it
// rides the DevTools screencast.
export async function screencast(page: Page, rect: Rect, during: () => Promise<void>): Promise<RegionFrame[]> {
  const cdp = await page.context().newCDPSession(page)
  const frames: { png: Buffer; cssWidth: number }[] = []
  cdp.on("Page.screencastFrame", (f) => {
    frames.push({ png: Buffer.from(f.data, "base64"), cssWidth: f.metadata.deviceWidth })
    // A frame can arrive as the session closes, when its ack has nowhere to go.
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 })
  let from = 0
  try {
    // The screencast can open on a blank surface before it sends what is on screen, so it settles first.
    await expect.poll(() => frames.length).toBeGreaterThan(0)
    await page.waitForTimeout(200)
    from = frames.length
    await during()
  } finally {
    await cdp.send("Page.stopScreencast")
    await cdp.detach()
  }
  return Promise.all(frames.slice(from).map((f) => crop(f.png, rect, f.cssWidth)))
}

import { expect, type Page } from "@playwright/test"
import { buildTimeline, startOf, type Timeline } from "../../src/model/timeline"
import { round, type Round } from "../../src/model/types"
import { VIEWS } from "../fixtures"
import { engine, manifestOf } from "./engine"

// A frame settles on its still within the longest fast scrub (TL7's cap) plus a slow frame or two. Software WebKit on
// CI draws about once a second, so it gets longer.
export const SETTLE_MS = { default: 5_000, webkit: 30_000 }

// Ten or fifty distinct frames from a fixed seed, so a failure names the same frames on a rerun.
export function randomRounds(n: number, rounds: number, seed: number): Round[] {
  const out: Round[] = []
  let s = seed
  while (out.length < n) {
    s = (s * 16807) % 2147483647
    const r = round(1 + (s % rounds))
    if (r !== out.at(-1)) out.push(r)
  }
  return out
}

export async function timelineOf(page: Page, media: keyof typeof VIEWS): Promise<{ tl: Timeline; rounds: number }> {
  const manifest = await manifestOf(page, VIEWS[media])
  return { tl: buildTimeline(manifest.transitions), rounds: manifest.view.V_Rounds }
}

// The strip, the reel and the Slider under them, read from the page.
export function timeline(page: Page) {
  const track = page.locator('[data-part="strip-track"]')
  const strip = page.locator('[data-part="strip"]')
  const scroller = page.locator('[data-part="reel-scroller"]')
  return {
    slider: page.getByRole("slider", { name: "Timeline" }),
    // The whole-pixel point nearest frame axis `axis` on the strip, and the axis at that point. WebKit and Firefox
    // round the mouse to whole pixels, so the strip sees the rounded point. The track runs from the first tile's
    // centre to the last's.
    async stripPoint(near: number, rounds: number) {
      const t = (await track.boundingBox())!
      const s = (await strip.boundingBox())!
      const x = Math.round(t.x + (near / (rounds - 1)) * t.width)
      return { x, y: Math.round(s.y + s.height / 2), axis: ((x - t.x) / t.width) * (rounds - 1) }
    },
    async stripBox() {
      return (await strip.boundingBox())!
    },
    reelTile: (r: number) => scroller.locator(`[data-tile][data-round="${r}"]`),
    // A tap on a tile where it is now. The reel moves during playback, so Playwright's tap would wait for it to stop.
    async tapTile(r: number) {
      const b = (await scroller.locator(`[data-tile][data-round="${r}"]`).boundingBox())!
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
    },
    // The reel's scroll position in tiles, which is the frame axis under its fixed playhead.
    reelAxis: () =>
      scroller.evaluate((el) => {
        const tile = el.querySelector("[data-tile]")!.getBoundingClientRect().width
        return el.scrollLeft / tile
      }),
    tileWidth: async () => (await scroller.locator("[data-tile]").first().boundingBox())!.width,
    // The rounds whose tiles show inside the reel, nearest the playhead first.
    visibleTiles: () =>
      scroller.evaluate((el) => {
        const box = el.getBoundingClientRect()
        const mid = box.left + box.width / 2
        return [...el.querySelectorAll<HTMLElement>("[data-tile]")]
          .map((t) => ({ r: Number(t.dataset.round), b: t.getBoundingClientRect() }))
          .filter(({ b }) => b.left >= box.left && b.right <= box.right)
          .sort((a, b) => Math.abs(a.b.left + a.b.width / 2 - mid) - Math.abs(b.b.left + b.b.width / 2 - mid))
          .map(({ r }) => r)
      }),
    scroller,
  }
}

// Touches dispatched in the page, for the WebKit touch profiles, where Playwright has no CDP and no swipe. They drive
// the reel's ownership the way a finger does; the scroll itself is written alongside them. WebKit constructs neither
// Touch nor TouchEvent, so these are plain events of the touch types carrying the one list the reel reads.
export async function touch(page: Page, type: "touchstart" | "touchend", at: { x: number; y: number }) {
  await page.evaluate(
    ({ type, x, y }) => {
      const target = document.elementFromPoint(x, y)!
      const event = new Event(type, { bubbles: true, cancelable: true })
      Object.defineProperty(event, "touches", { value: type === "touchend" ? [] : [{ identifier: 1, target, clientX: x, clientY: y }] })
      target.dispatchEvent(event)
    },
    { type, ...at },
  )
}

// Waits for the playhead to rest on frame r with that frame's still on the stage. It polls every 50 ms, since
// expect.poll's backoff would add up to a second to each of @scrub's 50 taps.
export async function settledOn(page: Page, tl: Timeline, r: number, timeout: number) {
  const e = engine(page)
  await expect
    .poll(async () => ({ tag: (await e.position()).tag, last: await e.last() }), { message: `settles on R${r}`, timeout, intervals: [50] })
    .toMatchObject({ tag: "paused", last: { source: "still", shown: startOf(tl, r) } })
}

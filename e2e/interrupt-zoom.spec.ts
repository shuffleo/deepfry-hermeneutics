import type { Page } from "@playwright/test"
import { startOf } from "../src/model/timeline"
import { round, type ViewManifest } from "../src/model/types"
import { expect, pressSpace, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { ENDS } from "./probes/loupe"
import { panel } from "./probes/panel"
import {
  doubleTap,
  drag,
  finger,
  FIT,
  frameAt,
  onFrame,
  pageAt,
  panLimit,
  pinch,
  restingView,
  rubberband,
  stageBox,
  touches,
  touchProjects,
  view,
  viewAbout,
  waitView,
  ZOOM,
} from "./probes/zoom"

const even = (px: number) => 2 * Math.round(px / 2)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const doubleTapAt = (f: { x: number; y: number }) => {
  const s = ZOOM.doubleTap
  return { scale: s, x: clamp(f.x - 0.5, -panLimit(s), panLimit(s)), y: clamp(f.y - 0.5, -panLimit(s), panLimit(s)) }
}

function boxedRound(manifest: ViewManifest) {
  const counts = new Map<number, number>()
  for (const s of manifest.stats) if (s.S_Box && s.S_At.pos === 0) counts.set(s.S_At.round, (counts.get(s.S_At.round) ?? 0) + 1)
  return round([...counts].sort((a, b) => b[1] - a[1])[0]![0])
}

// In each box's own order: the box a tap picks paints last, so the paint order moves.
const drawnBoxes = (page: Page) =>
  page.locator('[data-part="boxes"] [data-part="box"]').evaluateAll((rects) =>
    (rects as SVGGraphicsElement[]).toSorted((a, b) => Number(a.dataset.i) - Number(b.dataset.i)).map((rect) => {
      const svg = rect.ownerSVGElement!.getBoundingClientRect()
      const b = rect.getBBox()
      return { x: svg.x + b.x, y: svg.y + b.y, width: b.width, height: b.height }
    }),
  )

test.describe("@interrupt touch zoom", () => {
  test.use({ bboxEnabled: true })
  test.beforeEach(touchProjects)

  test("a second finger landing during a one-finger pan becomes a pinch from where the view stands, with no jump", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const { b, c } = await stageBox(page)
    await touches(page, doubleTap(c))
    const s = ZOOM.doubleTap
    const zoomed = doubleTapAt(frameAt(b, c, FIT))
    await waitView(page, zoomed, 1e-6)

    const a = { x: c.x - 30, y: c.y }
    await touches(page, [...drag(c, a, { lift: false }), 80])
    const panned = { scale: s, x: zoomed.x + 30 / (s * b.width), y: zoomed.y }
    await waitView(page, panned, 1e-3)

    const second = { x: c.x + 60, y: c.y }
    await touches(page, [finger.down(2, second), 80])
    await page.waitForTimeout(200)
    await waitView(page, panned, 1e-9, "no jump as the second finger lands")

    const m0 = { x: (a.x + second.x) / 2, y: c.y }
    const f0 = frameAt(b, m0, await view(page))
    const spread = { x: c.x + 96, y: c.y }
    await touches(page, [[{ kind: "move", id: 2, ...spread }], 80])
    const scale = (s * (spread.x - a.x)) / (second.x - a.x)
    await waitView(page, viewAbout(b, { x: (a.x + spread.x) / 2, y: c.y }, f0, scale), 1e-3, "a pinch about the two fingers")
    await touches(page, [finger.up(1, a), finger.up(2, spread)])
  })

  test("one of two fingers lifting mid-pinch hands the gesture to a one-finger pan with no jump", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const { b, c } = await stageBox(page)
    const d = even(b.width * 0.2)
    const f = frameAt(b, c, FIT)
    await touches(page, [...pinch(c, d, 2 * d, { lift: false }), 80])
    const pinched = viewAbout(b, c, f, 2)
    await waitView(page, pinched, 1e-3)

    const left = { x: c.x - d, y: c.y }
    await touches(page, [finger.up(2, { x: c.x + d, y: c.y }), 80])
    await page.waitForTimeout(200)
    await waitView(page, pinched, 1e-9, "no jump as a finger lifts")

    const to = { x: left.x - 20, y: left.y - 10 }
    await touches(page, [...drag(left, to, { down: false, lift: false }), 80])
    await waitView(page, { scale: 2, x: pinched.x + 20 / (2 * b.width), y: pinched.y + 10 / (2 * b.height) }, 1e-3, "the last finger pans 1:1")
    await touches(page, [finger.up(1, to)])
  })

  test("a double tap during the rubber band's spring-back returns to fit from where the view stands", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const { b, c } = await stageBox(page)
    const d = even(b.width * 0.1)
    const f = frameAt(b, c, FIT)
    await touches(page, pinch(c, d, 8 * d, { lift: false }))
    await waitView(page, viewAbout(b, c, f, ZOOM.max + rubberband(8 - ZOOM.max, 1)), 1e-3)
    await touches(page, [80, finger.up(1, { x: c.x - 4 * d, y: c.y }), finger.up(2, { x: c.x + 4 * d, y: c.y })])
    await page.waitForTimeout(80)
    await touches(page, doubleTap(c))
    await waitView(page, FIT, 1e-6, "back to fit")
    await page.waitForTimeout(400)
    await waitView(page, FIT, 1e-9, "and stays there")
  })

  test("a finger landing mid double-tap zoom stops it where it stands, and nothing is left part-way", async ({ page, open }) => {
    await open()
    await engine(page).ready()
    const { c } = await stageBox(page)
    await touches(page, doubleTap(c))
    await page.waitForTimeout(ZOOM.animMs / 3)
    const to = { x: c.x - 40, y: c.y - 20 }
    await touches(page, [...drag(c, to, { lift: false }), 80, finger.up(1, to)])
    const v = await restingView(page)
    expect(v.scale).toBeGreaterThanOrEqual(1)
    expect(v.scale).toBeLessThanOrEqual(ZOOM.doubleTap)
    expect(Math.abs(v.x)).toBeLessThanOrEqual(panLimit(v.scale) + 1e-9)
    expect(Math.abs(v.y)).toBeLessThanOrEqual(panLimit(v.scale) + 1e-9)
    await page.waitForTimeout(600)
    expect(await view(page)).toMatchObject(v)
  })

  test("play pressed mid-pinch leaves the pinch in the fingers, and the zoom holds as the frames run", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    const { b, c } = await stageBox(page)
    const d = even(b.width * 0.2)
    const f = frameAt(b, c, FIT)
    await touches(page, [...pinch(c, d, 1.5 * d, { lift: false }), 80])
    await waitView(page, viewAbout(b, c, f, 1.5), 1e-3)
    await pressSpace(page)
    await touches(page, [...pinch(c, 1.5 * d, 2 * d, { down: false, lift: false, steps: 6 }), 80])
    await waitView(page, viewAbout(b, c, f, 2), 1e-3, "the pinch goes on through play")
    await touches(page, [finger.up(1, { x: c.x - d, y: c.y }), finger.up(2, { x: c.x + d, y: c.y })])
    await expect.poll(async () => (await e.position()).at, ENDS).toBeGreaterThan(800)
    await waitView(page, viewAbout(b, c, f, 2), 1e-3, "ZM5: the zoom holds while it plays")
    await pressSpace(page)
  })

  test("the sheet raised and lowered while zoomed keeps the view, and the boxes stay on their spots on the smaller stage", async ({ page, open }) => {
    await open()
    const e = engine(page)
    await e.ready()
    test.skip((await page.locator('[data-part="editor"]').getAttribute("data-layout")) !== "sheet", "the sheet arrangement only")
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const r = boxedRound(manifest)
    await e.send({ type: "TAP", to: r })
    await expect.poll(async () => (await e.position()).at, ENDS).toBe(startOf(tl, r))
    await page.getByRole("button", { name: "Bbox" }).click()
    await expect.poll(async () => (await drawnBoxes(page)).length, ENDS).toBeGreaterThan(0)
    const { b } = await stageBox(page)
    const frames = (await drawnBoxes(page)).map((box) => ({ ...frameAt(b, box, FIT), w: box.width / b.width }))

    const t = onFrame(b, { x: 0.6, y: 0.4 })
    const v = doubleTapAt(frameAt(b, t, FIT))
    await touches(page, doubleTap(t))
    await waitView(page, v, 1e-6)

    const boxesOn = async (stage: { x: number; y: number; width: number; height: number }) => {
      await expect
        .poll(async () => {
          const drawn = await drawnBoxes(page)
          return (
            drawn.length === frames.length &&
            drawn.every((box, i) => {
              const at = pageAt(stage, frames[i]!, v)
              return Math.abs(box.x - at.x) <= 1.5 && Math.abs(box.y - at.y) <= 1.5 && Math.abs(box.width - frames[i]!.w * stage.width * v.scale) <= 1.5
            })
          )
        }, ENDS)
        .toBe(true)
    }

    const p = panel(page)
    await p.raise.click()
    await expect(p.sheet).toHaveAttribute("data-snap", "up")
    await expect.poll(async () => (await stageBox(page)).b.width, ENDS).toBeLessThan(b.width)
    const small = await restingStage(page)
    await waitView(page, v, 1e-9, "the view is in frame units, so a smaller stage keeps it")
    await boxesOn(small)

    await p.close.click()
    await expect(p.sheet).toHaveAttribute("data-snap", "peek")
    await expect.poll(async () => Math.abs((await stageBox(page)).b.width - b.width), ENDS).toBeLessThanOrEqual(0.5)
    await waitView(page, v, 1e-9)
    await boxesOn((await stageBox(page)).b)
  })
})

// The stage's box once the sheet's motion has ended.
async function restingStage(page: Page) {
  let last = (await stageBox(page)).b
  await expect
    .poll(async () => {
      await page.waitForTimeout(150)
      const now = (await stageBox(page)).b
      const still = Math.abs(now.width - last.width) < 0.25 && Math.abs(now.y - last.y) < 0.25
      last = now
      return still
    }, ENDS)
    .toBe(true)
  return last
}

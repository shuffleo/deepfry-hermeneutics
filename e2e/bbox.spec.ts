import type { Page } from "@playwright/test"
import { FIT, frameToStage } from "../src/model/geometry"
import type { Timeline } from "../src/model/timeline"
import { round, type ViewManifest } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { key, panel, press } from "./probes/panel"
import { SETTLE_MS, settledOn } from "./probes/timeline"

type Box = { x: number; y: number; width: number; height: number }

// ST2: with bbox.show on "labels", Leo's labels and not the RAM++ tags, each box at or over bbox.minConf.
function shownOn(manifest: ViewManifest, r: number, minConf = DEFAULTS["bbox.minConf"]) {
  const labels = manifest.statLabels.filter((l) => l.L_Src !== "ram")
  return labels.flatMap((label) =>
    manifest.stats
      .filter((s) => s.S_Label === label.L_Id && s.S_At.round === r && s.S_Box && (s.S_Conf === undefined || s.S_Conf >= minConf))
      .map((s) => ({ label, box: s.S_Box! })),
  )
}

// ST6: "6 boxes on frame 7: 3 …, 2 …, 1 …", counted per label in the labels' order.
function statusFor(manifest: ViewManifest, r: number) {
  const shown = shownOn(manifest, r)
  if (shown.length === 0) return `No boxes on frame ${r}.`
  const counts = manifest.statLabels.flatMap((l) => {
    const n = shown.filter((s) => s.label.L_Id === l.L_Id).length
    return n ? [`${n} ${l.L_Name}`] : []
  })
  return `${shown.length} ${shown.length === 1 ? "box" : "boxes"} on frame ${r}: ${counts.join(", ")}.`
}

// Each box as the stage should draw it: frameToStage over the canvas, which is the frame at fit.
async function expectedBoxes(page: Page, manifest: ViewManifest, r: number): Promise<Box[]> {
  const canvas = (await page.locator('[data-region="stage"] canvas').boundingBox())!
  const frame = { x: canvas.x, y: canvas.y, w: canvas.width, h: canvas.height }
  return shownOn(manifest, r).map(({ box: b }) => {
    const a = frameToStage({ x: b.x, y: b.y }, frame, FIT)
    const z = frameToStage({ x: b.x + b.w, y: b.y + b.h }, frame, FIT)
    return { x: a.x, y: a.y, width: z.x - a.x, height: z.y - a.y }
  })
}

// Each drawn rect on the page, stroke aside: its box in the SVG's px units, offset by the SVG's position.
function drawnBoxes(page: Page): Promise<Box[]> {
  return page.locator('[data-part="boxes"] [data-part="box"]').evaluateAll((rects) =>
    rects.map((rect) => {
      const svg = (rect as SVGGraphicsElement).ownerSVGElement!.getBoundingClientRect()
      const b = (rect as SVGGraphicsElement).getBBox()
      return { x: svg.x + b.x, y: svg.y + b.y, width: b.width, height: b.height }
    }),
  )
}

function expectWithin(drawn: Box[], want: Box[], what: string) {
  expect(drawn.length, `${what}: boxes`).toBe(want.length)
  const order = (a: Box, b: Box) => a.y - b.y || a.x - b.x
  const [d, w] = [drawn.toSorted(order), want.toSorted(order)]
  for (const [i, box] of d.entries()) {
    for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(box[k] - w[i]![k]), `${what}: box ${i + 1} ${k} within 1 px`).toBeLessThanOrEqual(1)
  }
}

async function goTo(page: Page, tl: Timeline, r: number, browserName: string) {
  await engine(page).send({ type: "TAP", to: round(r) })
  await settledOn(page, tl, r, SETTLE_MS[browserName === "webkit" ? "webkit" : "default"])
}

test.describe("@bbox", () => {
  // ST1 to ST4, ST6 on frame 7, then ST3 between frames and on frame 8, and nothing with BBOX off.
  test("BBOX draws frame 7's boxes from stats.json over bbox.minConf within 1 px, says so, hides them between frames and with BBOX off", async ({ page, open, browserName }, info) => {
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const boxes = panel(page).boxes
    const status = page.locator('[data-part="box-layer"] [role="status"]')
    expect(shownOn(manifest, 7).length, "frame 7 has boxes to draw").toBeGreaterThan(0)
    await open()
    await engine(page).ready()
    await goTo(page, tl, 7, browserName)
    const bbox = key(page, "Bbox")
    await expect(bbox).toHaveAttribute("aria-pressed", "false")
    await expect(boxes).toHaveCount(0)

    await press(bbox, info)
    await expect(bbox).toHaveAttribute("aria-pressed", "true")
    await expect(boxes).toBeVisible()
    await expect(boxes).toHaveAttribute("aria-hidden", "true")
    expectWithin(await drawnBoxes(page), await expectedBoxes(page, manifest, 7), "frame 7")
    await expect(status).toHaveText(statusFor(manifest, 7))
    // ST4: each box in its label's color with a chip naming it.
    const rects = boxes.locator('[data-part="box"]')
    for (const rect of await rects.all()) {
      await expect(rect).toHaveAttribute("stroke-width", String(DEFAULTS["overlay.strokePx"]))
      await expect(rect).toHaveAttribute("fill-opacity", String(DEFAULTS["overlay.fill"] / 100))
    }
    const names = shownOn(manifest, 7).map((s) => s.label.L_Name)
    expect((await boxes.locator('[data-part="chip"]').allTextContents()).toSorted()).toEqual(names.toSorted())
    const offImage = await boxes.locator('[data-part="chip"]').evaluateAll((chips) => {
      const image = document.querySelector('[data-region="stage"] canvas')!.getBoundingClientRect()
      return chips.filter((el) => {
        const r = el.getBoundingClientRect()
        return r.left < image.left - 1 || r.right > image.right + 1 || r.top < image.top - 1 || r.bottom > image.bottom + 1
      }).length
    })
    expect(offImage, "chips outside the image").toBe(0)

    await engine(page).send({ type: "TAP", to: round(7), pos: 0.5 })
    await expect.poll(() => engine(page).position(), { timeout: 30_000 }).toMatchObject({ tag: "paused" })
    await expect(boxes, "ST3: none between frames").toHaveCount(0)

    await goTo(page, tl, 8, browserName)
    await expect(boxes).toBeVisible()
    expectWithin(await drawnBoxes(page), await expectedBoxes(page, manifest, 8), "frame 8")
    await expect(status).toHaveText(statusFor(manifest, 8))

    await press(bbox, info)
    await expect(bbox).toHaveAttribute("aria-pressed", "false")
    await expect(boxes).toHaveCount(0)
    await expect(status).toHaveText("")
  })

  // Every frame has boxes at the default floor, so the highest floor finds one that has none.
  test("a frame with none of the shown labels' boxes over bbox.minConf says so", async ({ page, settings, browserName }, info) => {
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const floor = 1
    const empty = manifest.frames.map((f) => f.F_Round).find((r) => shownOn(manifest, r, floor).length === 0)
    expect(empty, `a frame with no box at ${floor}`).toBeDefined()
    await settings({ "bbox.minConf": floor }, { tools: false })
    await engine(page).ready()
    await goTo(page, tl, empty!, browserName)
    await press(key(page, "Bbox"), info)
    await expect(page.locator('[data-part="box-layer"] [role="status"]')).toHaveText(`No boxes on frame ${empty}.`)
    await expect(panel(page).boxes).toHaveCount(0)
  })
})

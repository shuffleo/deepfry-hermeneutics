import type { Page } from "@playwright/test"
import names from "../content/label-names.json" with { type: "json" }
import { FIT, frameToStage, stageCover } from "../src/model/geometry"
import { anchorAt, FRAME_TOLERANCE_MS, startOf, type Timeline } from "../src/model/timeline"
import { round, type StatEvent, type StatLabel, type ViewManifest } from "../src/model/types"
import { unreachable } from "../src/model/unreachable"
import { DEFAULTS } from "../src/settings/file"
import { expect, pressSpace, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { ENDS } from "./probes/loupe"
import { key, panel, press } from "./probes/panel"
import { SETTLE_MS, settledOn } from "./probes/timeline"

type Box = { x: number; y: number; width: number; height: number }

// ST2: bbox.show picks Leo's labels, the RAM++ tags or all of them. A detector box shows at or over bbox.minConf; a
// reviewed relabel has no score for its own label, so it shows only while the floor is at or under the run's D_BoxThr,
// whatever its proposal scored; a hand box always shows.
const SHOWS = { labels: (src: string) => src !== "ram", tags: (src: string) => src === "ram", all: () => true }

function shows(s: StatEvent, minConf: number, boxThr: number) {
  switch (s.S_Src) {
    case "gdino":
      return s.S_Conf! >= minConf
    case "review":
      return minConf <= boxThr
    case "hand":
      return true
    default:
      return unreachable(s.S_Src)
  }
}

function shownOn(manifest: ViewManifest, r: number, minConf = DEFAULTS["bbox.minConf"]) {
  const labels = manifest.statLabels.filter((l) => publicLabel(l) && SHOWS[DEFAULTS["bbox.show"]](l.L_Src))
  return labels.flatMap((label) =>
    manifest.stats
      .filter((s) => s.S_Label === label.L_Id && s.S_At.round === r && s.S_Box && shows(s, minConf, manifest.run!.D_BoxThr))
      .map((s) => ({ label, box: s.S_Box!, src: s.S_Src })),
  )
}

const publicLabel = (l: StatLabel) => l.L_Id !== "chinese-chars"
const displayNames: Record<string, { hant: string; name?: string } | undefined> = names
const hantOf = (l: StatLabel) => l.L_NameHant ?? displayNames[l.L_Id]?.hant
const named = (l: StatLabel) => `${hantOf(l)} ${displayNames[l.L_Id]?.name ?? l.L_Name.replace(/^舞獅 /, "")}`

// ST6: "6 boxes on frame 7: 3 …, 2 …, 1 …", counted per label in the labels' order.
function statusFor(manifest: ViewManifest, r: number, minConf = DEFAULTS["bbox.minConf"]) {
  const shown = shownOn(manifest, r, minConf)
  if (shown.length === 0) return `No boxes on frame ${r}.`
  const counts = manifest.statLabels.flatMap((l) => {
    const n = shown.filter((s) => s.label.L_Id === l.L_Id).length
    return n ? [`${n} ${named(l)}`] : []
  })
  return `${shown.length} ${shown.length === 1 ? "box" : "boxes"} on frame ${r}: ${counts.join(", ")}.`
}

// Each box as the stage should draw it: frameToStage over the canvas, which is the frame at fit.
async function expectedBoxes(page: Page, manifest: ViewManifest, r: number): Promise<Box[]> {
  const canvas = (await page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]').boundingBox())!
  const frame = { x: canvas.x, y: canvas.y, w: canvas.width, h: canvas.height }
  return shownOn(manifest, r).map(({ box: b }) => {
    const a = frameToStage({ x: b.x, y: b.y }, frame, FIT, stageCover(manifest.view))
    const z = frameToStage({ x: b.x + b.w, y: b.y + b.h }, frame, FIT, stageCover(manifest.view))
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
  // Each box the file holds against the nearest drawn one, as boxes whose tops differ by a fraction of a pixel sort
  // either way.
  const keys = ["x", "y", "width", "height"] as const
  const gap = (a: Box, b: Box) => Math.max(...keys.map((k) => Math.abs(a[k] - b[k])))
  const left = [...drawn]
  for (const [i, w] of want.entries()) {
    const box = left.splice(left.reduce((best, d, j) => (gap(d, w) < gap(left[best]!, w) ? j : best), 0), 1)[0]!
    for (const k of keys) expect(Math.abs(box[k] - w[k]), `${what}: box ${i + 1} ${k} within 1 px`).toBeLessThanOrEqual(1)
  }
}

async function goTo(page: Page, tl: Timeline, r: number, browserName: string) {
  await engine(page).send({ type: "TAP", to: round(r) })
  await settledOn(page, tl, r, SETTLE_MS[browserName === "webkit" ? "webkit" : "default"])
}

type Pt = { x: number; y: number }
const within = (b: Box, p: Pt, pad = 0) => p.x > b.x - pad && p.x < b.x + b.width + pad && p.y > b.y - pad && p.y < b.y + b.height + pad
// Within d of the outline, inside or out.
const nearOutline = (b: Box, p: Pt, d: number) => within(b, p, d) && !within({ x: b.x + d, y: b.y + d, width: b.width - 2 * d, height: b.height - 2 * d }, p)
const area = (b: Box) => b.width * b.height

// The frame that shows the most boxes, which overlap the most.
const densest = (manifest: ViewManifest) => manifest.frames.map((f) => f.F_Round).reduce((a, b) => (shownOn(manifest, b).length > shownOn(manifest, a).length ? b : a))

const boxesOf = (page: Page, which: string) =>
  page.locator(`[data-part="boxes"] ${which}`).evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height, i: el.getAttribute("data-i"), text: el.textContent ?? "" }
    }),
  )

// The drawn box the stage holds as meant, stroke aside.
const hotBox = (page: Page) =>
  page.locator('[data-part="boxes"] [data-part="box"][data-hot]').evaluateAll((rects) =>
    rects.map((rect) => {
      const svg = (rect as SVGGraphicsElement).ownerSVGElement!.getBoundingClientRect()
      const b = (rect as SVGGraphicsElement).getBBox()
      return { x: svg.x + b.x, y: svg.y + b.y, width: b.width, height: b.height }
    }),
  )

// Points on the canvas, every 3 px, that pass a test.
async function find(page: Page, test: (p: Pt) => boolean) {
  const c = (await page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]').boundingBox())!
  for (let y = c.y + 2; y < c.y + c.height - 2; y += 3) for (let x = c.x + 2; x < c.x + c.width - 2; x += 3) if (test({ x, y })) return { x, y }
  return null
}

test.describe("@bbox", () => {
  test.use({ bboxEnabled: true })
  test("BBOX aligns with the replacement canvas after switching models and playing", async ({ page, open, browserName }, info) => {
    test.slow(browserName === "webkit", "two model switches and playback on software WebKit")
    const manifest = await manifestOf(page, VIEW)
    const editor = page.locator('[data-part="editor"]')
    const model = (name: string) => page.locator('[data-part="model-control"]').getByRole("radio", { name, exact: true })
    const screen = page.locator('[data-region="stage"] [data-kit="display-screen"]')
    const timeout = SETTLE_MS[browserName === "webkit" ? "webkit" : "default"]
    await open()
    await press(model("Krea"), info)
    await expect(editor).toHaveAttribute("data-view", "hk.krea", { timeout })
    await press(key(page, "Play"), info)
    const wheel = page.getByRole("slider", { name: "Frames" })
    await expect(wheel).not.toHaveAttribute("aria-valuenow", "1", { timeout })
    await press(model("Nano Banana"), info)
    await expect(editor).toHaveAttribute("data-view", VIEW, { timeout })
    const bbox = key(page, "Bbox")
    await press(bbox, info)
    await expect(bbox).toHaveAttribute("aria-pressed", "true")
    await expect(screen).toHaveAttribute("data-source-blend", "false", { timeout })
    await expect(screen.locator('[data-layer="image"]')).toHaveCSS("opacity", "1")
    await expect(screen.locator('[data-part="box-layer"] [role="status"]')).toHaveText(statusFor(manifest, 1))
    expectWithin(await drawnBoxes(page), await expectedBoxes(page, manifest, 1), "frame 1 after returning to Nano Banana")
  })

  // ST1 to ST4, ST6 on frame 7, then ST3 between frames and on frame 8, and nothing with BBOX off.
  test("BBOX draws frame 7's boxes from stats.json over bbox.minConf within 1 px, says so, keeps them paused between frames, and hides them with BBOX off", async ({ page, open, browserName }, info) => {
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
    expect(manifest.stats.some((s) => s.S_At.round === 7 && s.S_Label === "chinese-chars" && s.S_Box)).toBe(true)
    await expect(boxes.locator('[data-label="chinese-chars"]')).toHaveCount(0)
    // ST4: each box in its label's color with a chip naming it.
    const rects = boxes.locator('[data-part="box"]')
    for (const rect of await rects.all()) {
      await expect(rect).toHaveAttribute("stroke-width", String(DEFAULTS["overlay.strokePx"]))
      await expect(rect).toHaveAttribute("fill-opacity", String(DEFAULTS["overlay.fill"] / 100))
    }
    const names = shownOn(manifest, 7).map((s) => named(s.label))
    expect((await boxes.locator('[data-part="chip"]').allTextContents()).toSorted()).toEqual(names.toSorted())
    const offImage = await boxes.locator('[data-part="chip"]').evaluateAll((chips) => {
      const image = document.querySelector('[data-region="stage"] canvas[data-part="stage-canvas"]')!.getBoundingClientRect()
      return chips.filter((el) => {
        const r = el.getBoundingClientRect()
        return r.left < image.left - 1 || r.right > image.right + 1 || r.top < image.top - 1 || r.bottom > image.bottom + 1
      }).length
    })
    expect(offImage, "chips outside the image").toBe(0)

    // ST3, after Leo: paused between frames 7 and 8 the stage shows frame 7 whole, and BBOX its boxes.
    await engine(page).send({ type: "TAP", to: round(7), pos: 0.5 })
    await expect.poll(() => engine(page).position(), { timeout: 30_000 }).toMatchObject({ tag: "paused" })
    await expect(status).toHaveText(statusFor(manifest, 7))
    expectWithin(await drawnBoxes(page), await expectedBoxes(page, manifest, 7), "frame 7, paused after it")

    await goTo(page, tl, 8, browserName)
    await expect(boxes).toBeVisible()
    expectWithin(await drawnBoxes(page), await expectedBoxes(page, manifest, 8), "frame 8")
    await expect(status).toHaveText(statusFor(manifest, 8))

    await press(bbox, info)
    await expect(bbox).toHaveAttribute("aria-pressed", "false")
    await expect(boxes).toHaveCount(0)
    await expect(status).toHaveText("")
  })

  // BBOX can be switched on during playback and stays on through a pause and a step.
  for (const via of ["the BBOX key", "B"] as const) {
    test(`Space plays, ${via} shows each frame's boxes as play reaches it, Space pauses with them on, a step moves them, and off hides them`, async ({ page, open }, info) => {
      test.skip(!!info.project.use.hasTouch, "Space and B are a keyboard's")
      const manifest = await manifestOf(page, VIEW)
      const tl = timelineFor(manifest)
      const bbox = key(page, "Bbox")
      const toggle = () => (via === "B" ? page.keyboard.press("b") : bbox.click())
      const now = () =>
        page.evaluate(() => ({
          status: document.querySelector('[data-part="box-layer"] [role="status"]')?.textContent ?? "",
          drawn: document.querySelectorAll('[data-part="boxes"] [data-part="box"]').length,
          ...window.__hkEngine!.position(),
        }))
      const shows = (n: Awaited<ReturnType<typeof now>>) => {
        const r = anchorAt(tl, n.at).round
        return n.status === statusFor(manifest, r) && n.drawn === shownOn(manifest, r).length ? r : 0
      }
      await open()
      await engine(page).ready()
      await pressSpace(page)
      await expect.poll(async () => (await now()).tag).toBe("playing")
      await toggle()
      await expect(bbox).toHaveAttribute("aria-pressed", "true")
      expect((await now()).tag, "BBOX leaves the stills playing").toBe("playing")

      const reached = new Set<number>()
      await expect
        .poll(
          async () => {
            const n = await now()
            if (n.tag === "playing" && shows(n)) reached.add(shows(n))
            return reached.size
          },
          { message: "frames play reaches show their boxes", timeout: 20_000, intervals: [50] },
        )
        .toBeGreaterThanOrEqual(2)

      await page.keyboard.press("Space")
      await expect.poll(async () => (await now()).tag).toBe("paused")
      await expect(bbox, "a pause leaves BBOX on").toHaveAttribute("aria-pressed", "true")
      await expect.poll(async () => shows(await now()), { message: "the paused frame's boxes" }).toBeGreaterThan(0)
      const stopped = await now()
      const paused = shows(stopped)
      // A pause within a frame's tolerance of the next start already counts as there, so the step goes one further.
      const next = startOf(tl, round(paused + 1)) - stopped.at <= FRAME_TOLERANCE_MS ? paused + 2 : paused + 1

      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await page.keyboard.press("ArrowRight")
      await expect.poll(async () => shows(await now()), { message: "a step shows the next frame's boxes" }).toBe(next)

      await toggle()
      await expect(bbox).toHaveAttribute("aria-pressed", "false")
      await expect(panel(page).boxes).toHaveCount(0)
      expect(await now(), "off says nothing and leaves the transport paused").toMatchObject({ status: "", tag: "paused" })
    })
  }

  test("boxes stay mounted across Space playback and held arrow keys until BBOX is switched off", async ({ page, open, browserName }, info) => {
    test.skip(!!info.project.use.hasTouch, "covers keyboard shortcuts")
    const manifest = await manifestOf(page, VIEW)
    const timeline = timelineFor(manifest)
    const e = engine(page)
    const bbox = key(page, "Bbox")
    const status = page.locator('[data-part="box-layer"] [role="status"]')
    await open()
    await e.ready()
    await goTo(page, timeline, 7, browserName)
    await bbox.click()
    await expect(status).toHaveText(statusFor(manifest, 7))
    const overlay = await page.locator('[data-part="box-layer"]').evaluateHandle((layer) => {
      let gaps = 0
      const selector = '[data-part="boxes"]'
      const observer = new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.removedNodes) {
            if (node instanceof Element && node.matches(selector)) gaps++
          }
        }
      })
      observer.observe(layer, { childList: true })
      return { gaps: () => gaps, stop: () => observer.disconnect() }
    })
    try {
      await pressSpace(page)
      await expect.poll(async () => (await e.position()).tag).toBe("playing")
      const laterStatuses = new Set(manifest.frames.slice(7).map(({ F_Round }) => statusFor(manifest, F_Round)))
      await expect.poll(async () => laterStatuses.has((await status.textContent()) ?? ""), {
        message: "playing shows the boxes for a later frame",
        timeout: browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default,
      }).toBe(true)
      await pressSpace(page)
      await expect.poll(async () => (await e.position()).tag).toBe("paused")
      await expect(status).toHaveText(statusFor(manifest, anchorAt(timeline, (await e.position()).at).round))

      for (const [arrow, direction] of [["ArrowRight", 1], ["ArrowLeft", -1]] as const) {
        const before = anchorAt(timeline, (await e.position()).at).round
        await page.keyboard.down(arrow)
        try {
          await expect.poll(async () => {
            const { at, tag } = await e.position()
            const frame = anchorAt(timeline, at).round
            return tag === "shuttling" && Math.sign(frame - before) === direction
          }).toBe(true)
        } finally {
          await page.keyboard.up(arrow)
        }
        await expect.poll(async () => (await e.position()).tag).toBe("paused")
        await expect(status).toHaveText(statusFor(manifest, anchorAt(timeline, (await e.position()).at).round))
      }
      expect(await overlay.evaluate(({ gaps }) => gaps())).toBe(0)

      await pressSpace(page)
      await expect.poll(async () => (await e.position()).tag).toBe("playing")
      await page.keyboard.press("b")
      await expect(bbox).toHaveAttribute("aria-pressed", "false")
      await expect(panel(page).boxes).toHaveCount(0)
      await expect.poll(async () => (await e.position()).tag).toBe("playing")
    } finally {
      await overlay.evaluate(({ stop }) => stop())
      await overlay.dispose()
    }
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

  // ST2: BBOX draws a reviewed relabel at the run's own threshold and drops it just over, even where its proposal
  // scored higher than that floor. The corresponding Counts agreement is covered in counts.spec.ts.
  for (const over of [false, true]) {
    test(`BBOX filters reviewed relabels with the floor ${over ? "just over" : "at"} the run's threshold`, async ({ page, settings, browserName }, info) => {
      const manifest = await manifestOf(page, VIEW)
      const thr = manifest.run!.D_BoxThr
      const raised = Math.round((thr + 0.01) * 100) / 100
      const floor = over ? raised : thr
      const lifted = (r: number) => manifest.stats.filter((s) => s.S_Src === "review" && s.S_At.round === r && s.S_FromConf! > raised).length
      const r = manifest.frames.map((f) => f.F_Round).reduce((a, b) => (lifted(b) > lifted(a) ? b : a))
      expect(lifted(r), `frame ${r}: relabels whose proposal scored over ${raised}`).toBeGreaterThan(0)
      const shown = shownOn(manifest, r, floor)
      expect(shown.some((s) => s.src === "review"), `frame ${r} at ${floor}: relabels shown`).toBe(!over)
      await settings({ "bbox.minConf": floor }, { tools: false })
      await engine(page).ready()
      if (r !== 1) await goTo(page, timelineFor(manifest), r, browserName)
      await press(key(page, "Bbox"), info)
      await expect(page.locator('[data-part="box-layer"] [role="status"]')).toHaveText(statusFor(manifest, r, floor))
      const boxes = panel(page).boxes.locator('[data-part="box"]')
      await expect(boxes).toHaveCount(shown.length)
    })
  }

  // Leo: where boxes overlap, the one the pointer means comes forward, label and all. A chip under the pointer comes
  // first, then an outline near it, then the smallest box around it, whatever paints on top; the layer never takes
  // the stage's own input.
  test("on the densest frame the box the pointer means paints over the rest with its chip, and the loupe still takes the click", async ({ page, open, browserName }, info) => {
    test.skip(!!info.project.use.hasTouch, "a hovering pointer")
    const manifest = await manifestOf(page, VIEW)
    const r = densest(manifest)
    await open()
    await engine(page).ready()
    await goTo(page, timelineFor(manifest), r, browserName)
    await press(key(page, "Bbox"), info)
    const boxes = panel(page).boxes
    await expect(boxes).toBeVisible()
    const want = await expectedBoxes(page, manifest, r)
    const chips = await boxesOf(page, '[data-part="chip"]')
    const onChip = (p: Pt) => chips.some((c) => within(c, p, 2))
    const clear = (p: Pt, d: number, but?: Box) => !onChip(p) && want.every((b) => b === but || !nearOutline(b, p, d))

    // Inside two boxes or more, away from every outline and chip: the smallest of them.
    const around = (p: Pt) => want.filter((b) => within(b, p))
    const deep = await find(page, (p) => around(p).length >= 2 && clear(p, 10))
    expect(deep, `frame ${r} has a point inside overlapping boxes`).not.toBeNull()
    await page.mouse.move(deep!.x, deep!.y)
    const smallest = around(deep!).reduce((a, b) => (area(b) < area(a) ? b : a))
    await expect.poll(() => hotBox(page).then((h) => h.length)).toBe(1)
    expectWithin(await hotBox(page), [smallest], "the smallest box around the pointer")
    await expect(boxes.locator('[data-part="box"]').last(), "it paints over the rest").toHaveAttribute("data-hot", "")
    await expect(boxes.locator('[data-part="chip"]').last(), "and so does its chip").toHaveAttribute("data-hot", "")
    await expect
      .poll(() => boxes.locator('[data-part="box"]:not([data-hot])').first().evaluate((el) => Number(getComputedStyle(el).opacity)), { message: "the rest step back" })
      .toBeLessThan(1)

    // On the outline of a box, inside a smaller one: the outline's box, not the smaller one around the pointer.
    const outline = await find(page, (p) => {
      const on = want.filter((b) => nearOutline(b, p, 2))
      return on.length === 1 && clear(p, 10, on[0]) && around(p).some((b) => b !== on[0] && area(b) < area(on[0]!))
    })
    const edge = outline ?? (await find(page, (p) => want.filter((b) => nearOutline(b, p, 2)).length === 1 && clear(p, 10, want.find((b) => nearOutline(b, p, 2)))))
    const edgeOf = want.find((b) => nearOutline(b, edge!, 2))!
    await page.mouse.move(edge!.x, edge!.y)
    await expect.poll(async () => (await hotBox(page))[0]?.width).toBeCloseTo(edgeOf.width, 0)
    expectWithin(await hotBox(page), [edgeOf], "the box whose outline is under the pointer")

    await page.mouse.move(1, 1)
    await expect(boxes.locator("[data-hot]"), "nothing is held once the pointer leaves").toHaveCount(0)

    // Back in on a chip no other chip covers: that chip's box, and the chip stays where it was.
    const chip = chips.find((c) => chips.every((o) => o === c || !within(o, { x: c.x + c.width / 2, y: c.y + c.height / 2 }, 1)))!
    await page.mouse.move(chip.x + chip.width / 2, chip.y + chip.height / 2)
    await expect(boxes.locator(`[data-part="chip"][data-i="${chip.i}"]`)).toHaveAttribute("data-hot", "")
    await expect(boxes.locator(`[data-part="box"][data-i="${chip.i}"]`)).toHaveAttribute("data-hot", "")
    const moved = (await boxesOf(page, `[data-part="chip"][data-i="${chip.i}"]`))[0]!
    expect(moved.y, "hovering never moves a chip").toBe(chip.y)
    expect(moved.x + moved.width, "nor its right edge").toBeCloseTo(chip.x + chip.width, 0)
    expect(moved.x, "one the image's edge cuts short reaches left only, over where it rests").toBeLessThanOrEqual(chip.x + 0.5)

    await page.mouse.click(deep!.x, deep!.y)
    await expect(page.locator('[data-part="loupe"]'), "LP1: the click still shows the loupe").toBeVisible()
  })

  // Leo: the BBOX layer, chips and all, stays under the loupe. The lens is drawn on the stage's canvas, so the layer is
  // cut away where the lens and its rim stand, and follows it as it moves.
  test("the loupe stands over the boxes and their chips: the layer is cut away under the lens and its rim as it moves", async ({ page, open, browserName }, info) => {
    test.skip(!!info.project.use.hasTouch, "the loupe is available on fine pointers")
    const manifest = await manifestOf(page, VIEW)
    const r = densest(manifest)
    await open()
    await engine(page).ready()
    await goTo(page, timelineFor(manifest), r, browserName)
    await press(key(page, "Bbox"), info)
    await expect(panel(page).boxes).toBeVisible()
    await press(key(page, "Loupe"), info)
    const lens = page.locator('[data-part="loupe"]')
    await expect(lens).toBeVisible()

    const hole = () =>
      page.locator('[data-part="box-layer"]').evaluate((el) => {
        const cs = getComputedStyle(el)
        const m = /circle at ([\d.]+)px ([\d.]+)px, (?:transparent|rgba\([^)]*\)) ([\d.]+)px/.exec(cs.maskImage || cs.getPropertyValue("-webkit-mask-image"))
        const s = el.getBoundingClientRect()
        return m ? { x: s.x + Number(m[1]), y: s.y + Number(m[2]), r: Number(m[3]) } : null
      })
    const ring = async () => {
      const b = (await lens.boundingBox())!
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }
    }
    const lined = async () => {
      const [h, g] = [await hole(), await ring()]
      return h ? Math.max(Math.hypot(h.x - g.x, h.y - g.y), Math.abs(h.r - 1 - g.r)) : Infinity
    }
    await expect.poll(lined, { message: "the hole stands on the lens, as wide as it and its rim" }).toBeLessThan(1.5)
    const g0 = await ring()
    const nearest = (b: Box) => Math.hypot(Math.max(b.x - g0.x, 0, g0.x - b.x - b.width), Math.max(b.y - g0.y, 0, g0.y - b.y - b.height))
    const under = (await boxesOf(page, '[data-part="box"], [data-part="chip"]')).filter((b) => nearest(b) < g0.r)
    expect(under.length, `frame ${r} draws boxes or chips where the lens stands`).toBeGreaterThan(0)

    await lens.focus()
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight")
    await expect.poll(lined, { message: "the hole follows the lens" }).toBeLessThan(1.5)
    const g = await ring()
    await page.mouse.move(g.x, g.y)
    await page.waitForTimeout(200)
    await expect(panel(page).boxes.locator("[data-hot]"), "the lens points at no box").toHaveCount(0)
    await page.keyboard.press("Escape")
    // The hole shrinks with the lens's scale-out, which software WebKit stretches over seconds.
    await expect.poll(hole, { ...ENDS, message: "with the loupe gone, nothing is cut away" }).toBeNull()
  })

  // A phone draws the boxes too small for a finger to land inside two of them clear of every outline, so a finger
  // picks by a label; the hover test above covers the rest of the order.
  test("a tap on a label picks its box without taking the stage's gestures, and a tap away from every box lets go", async ({ page, open, browserName }, info) => {
    test.skip(!info.project.use.hasTouch, "a finger")
    const manifest = await manifestOf(page, VIEW)
    const r = densest(manifest)
    await open()
    await engine(page).ready()
    await goTo(page, timelineFor(manifest), r, browserName)
    await press(key(page, "Bbox"), info)
    const boxes = panel(page).boxes
    await expect(boxes).toBeVisible()
    const want = await expectedBoxes(page, manifest, r)
    const chips = await boxesOf(page, '[data-part="chip"]')
    const centre = (c: Box) => ({ x: c.x + c.width / 2, y: c.y + c.height / 2 })
    const chip = chips.find((c) => chips.every((o) => o === c || !within(o, centre(c), 1)))!
    await page.touchscreen.tap(centre(chip).x, centre(chip).y)
    await expect(boxes.locator(`[data-part="chip"][data-i="${chip.i}"]`)).toHaveAttribute("data-hot", "")
    await expect(boxes.locator(`[data-part="box"][data-i="${chip.i}"]`)).toHaveAttribute("data-hot", "")
    await expect(boxes.locator('[data-part="box"]').last(), "it paints over the rest").toHaveAttribute("data-hot", "")
    await expect(page.locator('[data-part="loupe"]'), "a tap on the stage shows no loupe").toBeHidden()

    const around = (p: Pt) => want.filter((b) => within(b, p))
    const away = await find(page, (p) => around(p).length === 0 && !chips.some((c) => within(c, p, 2)) && want.every((b) => !nearOutline(b, p, 13)))
    await page.touchscreen.tap(away!.x, away!.y)
    await expect(boxes.locator("[data-hot]")).toHaveCount(0)
  })

  test("on the densest frame the chips of boxes that share a corner both show whole", async ({ page, settings, browserName }, info) => {
    test.skip(info.project.name !== "desktop-chromium", "layout, once")
    const manifest = await manifestOf(page, VIEW)
    const allBoxes = (r: number) => manifest.stats.filter((s) => s.S_At.round === r && s.S_Box && shows(s, DEFAULTS["bbox.minConf"], manifest.run!.D_BoxThr) && s.S_Label !== "chinese-chars").length
    const r = manifest.frames.map((f) => f.F_Round).reduce((a, b) => allBoxes(b) > allBoxes(a) ? b : a)
    await settings({ "bbox.show": "all" }, { tools: false })
    await engine(page).ready()
    await goTo(page, timelineFor(manifest), r, browserName)
    await press(key(page, "Bbox"), info)
    await expect(panel(page).boxes).toBeVisible()
    const rects = await boxesOf(page, '[data-part="box"]')
    const chips = new Map((await boxesOf(page, '[data-part="chip"]')).map((c) => [c.i, c]))
    const CHIP_H = 18
    const shared = rects.flatMap((a, n) => rects.slice(n + 1).filter((b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2 && Math.min(a.height, b.height) >= 2 * CHIP_H).map((b) => [a, b] as const))
    expect(shared.length, `frame ${r} has boxes sharing a corner`).toBeGreaterThan(0)
    for (const [a, b] of shared) {
      const [ca, cb] = [chips.get(a.i)!, chips.get(b.i)!]
      // Boxes from Leo's labels and the RAM++ tags differ by a pixel or so, which may leave a chip's edge under another.
      const overlap = Math.max(0, Math.min(ca.x + ca.width, cb.x + cb.width) - Math.max(ca.x, cb.x)) * Math.max(0, Math.min(ca.y + ca.height, cb.y + cb.height) - Math.max(ca.y, cb.y))
      expect(overlap / Math.min(ca.width, cb.width), `"${ca.text}" and "${cb.text}" at one corner overlap by under a pixel`).toBeLessThan(1)
    }
  })

  test("model tags and custom boxes share the same Chinese-first chip and status format", async ({ page, settings, browserName }, info) => {
    const manifest = await manifestOf(page, VIEW)
    await settings({ "bbox.minConf": 0.36, "bbox.show": "all" }, { tools: false })
    await engine(page).ready()
    await goTo(page, timelineFor(manifest), 23, browserName)
    await press(key(page, "Bbox"), info)

    const boxes = panel(page).boxes
    for (const [id, hant, name] of [
      ["neon-sign", "霓虹燈招牌", "neon sign"],
      ["lion-dance", "舞獅", "Lion dance"],
      ["tag:person", "路人", "person"],
      ["tag:building", "大廈", "building"],
    ]) {
      const box = boxes.locator(`[data-part="box"][data-label="${id}"]`).first()
      await expect(box).toBeVisible()
      const chip = boxes.locator(`[data-part="chip"][data-i="${await box.getAttribute("data-i")}"]`)
      await expect(chip).toHaveText(`${hant} ${name}`)
      await expect(chip.locator('[lang="zh-Hant-HK"]')).toHaveText(hant)
      await expect(chip.locator('[lang="en"]')).toHaveText(name)
      await expect(page.locator('[data-part="box-layer"] [role="status"]')).toContainText(`${hant} ${name}`)
    }
    await expect(boxes.locator('[data-label="chinese-chars"]')).toHaveCount(0)
  })

  // The active chip shows its whole name on any screen.
  test("labels show their Traditional Chinese then their English once, whole on the active chip", async ({ page, open, browserName }, info) => {
    const manifest = await manifestOf(page, VIEW)
    const hands = manifest.statLabels.filter((l) => publicLabel(l) && l.L_Src !== "ram")
    expect(hands.filter((l) => l.L_NameHant).length, "Leo's labels analysis names in Traditional Chinese").toBeGreaterThan(0)
    // The frame with a rider's box and the fewest boxes beside it, where a rider's chip can stand clear of the rest.
    const r = manifest.frames
      .map((f) => f.F_Round)
      .filter((n) => shownOn(manifest, n).some((s) => s.label.L_Id === "delivery-worker"))
      .reduce((a, b) => (shownOn(manifest, b).length < shownOn(manifest, a).length ? b : a))
    await open()
    await engine(page).ready()
    if (r !== 1) await goTo(page, timelineFor(manifest), r, browserName)
    await press(key(page, "Bbox"), info)
    const boxes = panel(page).boxes
    await expect(boxes).toBeVisible()

    const labelOf = new Map(await boxes.locator('[data-part="box"]').evaluateAll((els) => els.map((el) => [el.getAttribute("data-i"), el.getAttribute("data-label")!] as const)))
    const read = () =>
      boxes.locator('[data-part="chip"]').evaluateAll((els) =>
        els.map((el) => {
          const b = el.getBoundingClientRect()
          const hant = el.querySelector('[lang="zh-Hant-HK"]')
          return { i: el.getAttribute("data-i"), text: el.textContent ?? "", hant: hant?.textContent ?? null, x: b.x, y: b.y, width: b.width, height: b.height, cut: el.scrollWidth > el.clientWidth }
        }),
      )
    const chips = await read()
    for (const c of chips) {
      const l = manifest.statLabels.find((s) => s.L_Id === labelOf.get(c.i))!
      expect(c.text, `${l.L_Id}: its Traditional name then its English, without RAM++'s L_NameZh`).toBe(named(l))
      expect(c.hant, `${l.L_Id}: its Traditional name marked zh-Hant-HK`).toBe(hantOf(l))
    }

    // The rider's chip the image's right edge cuts shortest, at the leftmost point along its middle where a finger or
    // the pointer lands on it alone.
    const spot = (c: (typeof chips)[number]) => {
      for (let x = c.x + 2; x < c.x + c.width - 2; x += 2) {
        const at = { x, y: c.y + c.height / 2 }
        if (chips.every((o) => o === c || !within(o, at, 1))) return at
      }
      return undefined
    }
    const rider = chips.filter((c) => labelOf.get(c.i) === "delivery-worker" && spot(c)).sort((a, b) => Number(b.cut) - Number(a.cut) || b.x + b.width - (a.x + a.width))[0]
    expect(rider, "a rider's chip clear of the others").toBeDefined()
    const at = spot(rider!)!
    if (info.project.use.hasTouch) await page.touchscreen.tap(at.x, at.y)
    else await page.mouse.move(at.x, at.y)
    const hot = boxes.locator(`[data-part="chip"][data-i="${rider!.i}"]`)
    await expect(hot).toHaveAttribute("data-hot", "")
    await expect(boxes.locator('[data-part="chip"]').last(), "it paints over the rest").toHaveAttribute("data-hot", "")
    const canvas = (await page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]').boundingBox())!
    const meant = (await read()).find((c) => c.i === rider!.i)!
    expect(meant.cut, "the chip meant shows its whole name").toBe(false)
    expect(meant.x, "inside the image").toBeGreaterThanOrEqual(canvas.x - 0.5)
    expect(meant.x + meant.width, "inside the image").toBeLessThanOrEqual(canvas.x + canvas.width + 0.5)
    expect(meant.y, "where it rests").toBe(rider!.y)
    const phone = await page.locator('[data-device="phone"]').count() > 0
    await expect(hot.locator('[lang="zh-Hant-HK"]')).toHaveCSS("font-size", phone ? "10px" : "12px")
    await expect(hot.locator('[lang="en"]')).toHaveCSS("font-size", phone ? "9px" : "11px")
  })
})

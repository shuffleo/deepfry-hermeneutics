import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { FIT, frameToStage } from "../src/model/geometry"
import { type Timeline } from "../src/model/timeline"
import { round, type ViewManifest } from "../src/model/types"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { deviceOf, inspector, isPhone, WEBKIT_DUPLICATE } from "./probes/panel"
import { SETTLE_MS, settledOn } from "./probes/timeline"

const LABEL = "neon-sign"

// The label's boxes on frame r, which is both what the stage marks and what the inspector counts on that frame.
const onFrame = (manifest: ViewManifest, r: number) => manifest.stats.filter((s) => s.S_Label === LABEL && s.S_At.round === r && s.S_Box).length

// Each box of the label on frame r, as the stage should draw it: frameToStage over the canvas, which is the frame at fit.
async function expectedBoxes(page: Page, manifest: ViewManifest, r: number) {
  const canvas = (await page.locator('[data-region="stage"] canvas').boundingBox())!
  const frame = { x: canvas.x, y: canvas.y, w: canvas.width, h: canvas.height }
  return manifest.stats
    .filter((s) => s.S_Label === LABEL && s.S_At.round === r && s.S_At.pos === 0 && s.S_Box)
    .map(({ S_Box: b }) => {
      const a = frameToStage({ x: b!.x, y: b!.y }, frame, FIT)
      const z = frameToStage({ x: b!.x + b!.w, y: b!.y + b!.h }, frame, FIT)
      return { x: a.x, y: a.y, width: z.x - a.x, height: z.y - a.y }
    })
}

// Each drawn rect's geometry on the page, stroke aside: its box in the SVG's px units, offset by the SVG's position.
async function drawnBoxes(page: Page) {
  return page.locator('[data-part="boxes"] [data-part="box"]').evaluateAll((rects) =>
    rects.map((rect) => {
      const svg = (rect as SVGGraphicsElement).ownerSVGElement!.getBoundingClientRect()
      const b = (rect as SVGGraphicsElement).getBBox()
      return { x: svg.x + b.x, y: svg.y + b.y, width: b.width, height: b.height }
    }),
  )
}

function expectWithin(drawn: { x: number; y: number; width: number; height: number }[], want: typeof drawn, what: string) {
  expect(drawn.length, `${what}: boxes`).toBe(want.length)
  const order = (a: (typeof drawn)[number], b: (typeof drawn)[number]) => a.y - b.y || a.x - b.x
  const [d, w] = [[...drawn].sort(order), [...want].sort(order)]
  for (const [i, box] of d.entries()) {
    for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(box[k] - w[i]![k]), `${what}: box ${i + 1} ${k} within 1 px`).toBeLessThanOrEqual(1)
  }
}

async function openStats(page: Page, info: Parameters<typeof isPhone>[0]) {
  const p = inspector(page)
  await p.tab("Stats").click()
  return isPhone(info) ? p.card : p.region
}

async function goTo(page: Page, tl: Timeline, r: number, browserName: string) {
  await engine(page).send({ type: "TAP", to: round(r) })
  await settledOn(page, tl, r, SETTLE_MS[browserName === "webkit" ? "webkit" : "default"])
}

test.describe("@overlay", () => {

  // ST7 to ST9: boxes where Grounding DINO put them, carried through a step, hidden between frames, cleared on a second
  // tap, and a frame with none of a label says so in its row.
  test("a tapped label marks its boxes where Grounding DINO put them, carries them through steps, and says when there are none", async ({ page, open, browserName }, info) => {
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const p = inspector(page)
    await open()
    await engine(page).ready()
    await goTo(page, tl, 20, browserName)
    const scope = await openStats(page, info)
    const row = scope.locator(`[data-part="stat-row"][data-label="${LABEL}"]`)
    await row.click()
    await expect(row).toHaveAttribute("aria-pressed", "true")
    await expect(p.boxes).toBeVisible()
    expectWithin(await drawnBoxes(page), await expectedBoxes(page, manifest, 20), "frame 20")
    const name = manifest.statLabels.find((l) => l.L_Id === LABEL)!.L_Name
    await expect(page.getByRole("status").filter({ hasText: name })).toHaveText(`${name}: ${onFrame(manifest, 20)} marked on frame 20.`)

    await engine(page).send({ type: "STEP", dir: 1 })
    await settledOn(page, tl, 21, SETTLE_MS[browserName === "webkit" ? "webkit" : "default"])
    await expect(p.boxes).toBeVisible()
    expectWithin(await drawnBoxes(page), await expectedBoxes(page, manifest, 21), "frame 21 after a step")

    await engine(page).send({ type: "TAP", to: round(21), pos: 0.5 })
    await expect.poll(() => engine(page).position(), { timeout: 30_000 }).toMatchObject({ tag: "paused" })
    await expect(p.boxes, "ST7 hides boxes between frames").toBeHidden()

    await goTo(page, tl, 21, browserName)
    await expect(p.boxes).toBeVisible()
    await row.click()
    await expect(row).toHaveAttribute("aria-pressed", "false")
    await expect(p.boxes, "a second tap clears them").toBeHidden()

    const counts = manifest.statLabels.filter((l) => l.L_Kind === "count")
    const rounds = Array.from({ length: manifest.view.V_Rounds }, (_, i) => i + 1)
    const [empty, r] = rounds
      .flatMap((r) => counts.map((l) => [l, r] as const))
      .find(([l, r]) => !manifest.stats.some((s) => s.S_Label === l.L_Id && s.S_At.round === r))!
    await goTo(page, tl, r, browserName)
    if (isPhone(info)) await page.getByRole("button", { name: "All stats" }).click()
    const none = (isPhone(info) ? p.sheet : p.region).locator(`[data-part="stat-row"][data-label="${empty.L_Id}"]`)
    await none.click()
    await expect(none).toContainText("No boxes on this frame")
    await expect(p.boxes).toBeHidden()
  })

  // At 393 px every name and count shows whole, CJK included; contrast passes with boxes drawn; the tree reads right.
  test("every label and count shows whole, contrast passes and the inspector's tree reads right", async ({ page, open, browserName }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    await open()
    await engine(page).ready()
    await goTo(page, tl, 20, browserName)
    const scope = await openStats(page, info)
    await scope.locator(`[data-part="stat-row"][data-label="${LABEL}"]`).click()
    await expect(inspector(page).boxes).toBeVisible()

    const clipped = await scope.locator('[data-part="stat-row"]').evaluateAll((rows) =>
      rows.flatMap((row) =>
        [...row.querySelectorAll<HTMLElement>('[data-part="stat-name"], [data-kit="lcd"], [data-part="stat-total"]')]
          .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > window.innerWidth)
          .map((el) => `${row.getAttribute("data-label")}: ${el.textContent}`),
      ),
    )
    expect(clipped, "names and counts cut off").toEqual([])
    const chips = await page.locator('[data-part="boxes"] [data-part="chip"]').evaluateAll((els) => {
      const screen = document.querySelector('[data-kit="display-screen"]')!.getBoundingClientRect()
      return els.filter((el) => {
        const r = el.getBoundingClientRect()
        return r.left < screen.left - 1 || r.right > screen.right + 1 || r.top < screen.top - 1 || r.bottom > screen.bottom + 1
      }).length
    })
    expect(chips, "box chips outside the image").toBe(0)

    const { violations } = await new AxeBuilder({ page }).include('[data-region="inspector"]').include('[data-region="stage"]').withRules(["color-contrast"]).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([])

    const name = (id: string) => manifest.statLabels.find((l) => l.L_Id === id)!.L_Name
    if (isPhone(info)) {
      await expect(inspector(page).region).toMatchAriaSnapshot(`
        - region "Inspector":
          - tablist "Inspector":
            - tab "Notes"
            - tab "Stats" [selected]
          - tabpanel "Stats":
            - button "Open the full list"
            - list:
              - listitem:
                - button /${name(LABEL)}, ${onFrame(manifest, 20)} on this frame, \\d+ so far/ [pressed]
            - button "All stats"
      `)
    } else {
      await expect(inspector(page).region).toMatchAriaSnapshot(`
        - region "Inspector":
          - tablist "Inspector":
            - tab "Notes"
            - tab "Stats" [selected]
          - tabpanel "Stats":
            - heading "Counts" [level=2]
            - list:
              - listitem:
                - button /${name(LABEL)}, ${onFrame(manifest, 20)} on this frame, \\d+ so far/ [pressed]
            - heading "Noise" [level=2]
            - figure /Noise/
      `)
    }
  })
})

import type { Page } from "@playwright/test"
import { FIT, frameToStage } from "../src/model/geometry"
import { labelName, labelText } from "../src/model/labels"
import type { ViewManifest } from "../src/model/types"
import { expect, test, VIEW } from "./fixtures"
import { manifestOf } from "./probes/engine"

const ROUNDS = [1, 13, 32, 50]
const at = (manifest: ViewManifest, r: number) => `R${String(r).padStart(2, "0")} of ${manifest.view.V_Rounds}`

async function openAt(page: Page, manifest: ViewManifest, r: number) {
  await page.goto(`/dev/analysis/?${new URLSearchParams({ v: VIEW, r: String(r) })}`)
  await expect(page.locator('[data-part="at"]')).toHaveText(at(manifest, r))
}

type Drawn = { label: string; x: number; y: number; width: number; height: number }

// Each box of frame r as frameToStage puts it over the figure, which holds the frame at its own aspect ratio.
function expectedBoxes(manifest: ViewManifest, r: number, figure: { x: number; y: number; width: number; height: number }): Drawn[] {
  const frame = { x: figure.x, y: figure.y, w: figure.width, h: figure.height }
  return manifest.stats
    .filter((s) => s.S_At.round === r && s.S_Box)
    .map(({ S_Label, S_Box: b }) => {
      const a = frameToStage({ x: b!.x, y: b!.y }, frame, FIT)
      const z = frameToStage({ x: b!.x + b!.w, y: b!.y + b!.h }, frame, FIT)
      return { label: S_Label, x: a.x, y: a.y, width: z.x - a.x, height: z.y - a.y }
    })
}

test.describe("@analysis", () => {
  test("shows every metric's stored value at frames 1, 13, 32 and 50", async ({ page }) => {
    const manifest = await manifestOf(page, VIEW)
    for (const r of ROUNDS) {
      await openAt(page, manifest, r)
      await expect(page.locator("[data-metric]")).toHaveCount(manifest.measures.length)
      for (const g of manifest.measures) {
        await expect(page.locator(`[data-metric="${g.G_Id}"] [data-part="value"]`), `${g.G_Id} on R${r}`).toHaveText(String(g.G_Values[r - 1]))
      }
    }
  })

  test("draws every box of frames 1, 13, 32 and 50 where frameToStage puts it, within 1 px", async ({ page }) => {
    const manifest = await manifestOf(page, VIEW)
    for (const r of ROUNDS) {
      await openAt(page, manifest, r)
      const { figure, drawn } = await page.locator('[data-part="frame"]').evaluate((fig) => ({
        figure: fig.getBoundingClientRect().toJSON() as DOMRect,
        drawn: [...fig.querySelectorAll<HTMLElement>('[data-part="frame-boxes"] [data-part="box"]')].map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect()
          return { label: el.dataset.label!, x, y, width, height }
        }),
      }))
      const want = expectedBoxes(manifest, r, figure)
      expect(want.length, `R${r} has boxes in stats.json`).toBeGreaterThan(0)
      expect(drawn.length, `R${r}: boxes`).toBe(want.length)
      const order = (a: Drawn, b: Drawn) => a.label.localeCompare(b.label) || a.y - b.y || a.x - b.x || a.width - b.width
      const [d, w] = [drawn.toSorted(order), want.toSorted(order)]
      for (const [i, box] of d.entries()) {
        expect(box.label, `R${r}: box ${i + 1}`).toBe(w[i]!.label)
        for (const k of ["x", "y", "width", "height"] as const) {
          expect(Math.abs(box[k] - w[i]![k]), `R${r}: ${box.label} box ${i + 1} ${k} within 1 px`).toBeLessThanOrEqual(1)
        }
      }
      await expect(page.locator('[data-part="box-rows"] tbody tr')).toHaveCount(want.length)
    }
  })

  test("scores a detector box by its own score, and a relabelled box only by the label and score it was proposed with", async ({ page }) => {
    const manifest = await manifestOf(page, VIEW)
    const name = new Map(manifest.statLabels.map((l) => [l.L_Id, labelText(l)]))
    const r = manifest.stats.find((s) => s.S_Src === "review")!.S_At.round
    await openAt(page, manifest, r)
    const own = manifest.stats.filter((s) => s.S_At.round === r && s.S_Box)
    const scores = async (src: string) => (await page.locator(`[data-part="box-rows"] tbody tr[data-src="${src}"] td:nth-child(2)`).allTextContents()).map(text => text.trim().replace(/\s+/g, " "))
    const relabelled = own.filter((s) => s.S_Src === "review").map((s) => `relabelled from ${name.get(s.S_From!)} (${name.get(s.S_From!)} ${s.S_FromConf})`)
    expect((await scores("review")).toSorted(), `R${r}: review boxes`).toEqual(relabelled.toSorted())
    expect((await scores("gdino")).toSorted(), `R${r}: detector boxes`).toEqual(own.filter((s) => s.S_Src === "gdino").map((s) => String(s.S_Conf)).toSorted())
  })

  test("lists every RAM++ tag of frames 1, 13, 32 and 50 with its score, and the run", async ({ page }) => {
    const manifest = await manifestOf(page, VIEW)
    for (const r of ROUNDS) {
      await openAt(page, manifest, r)
      const tags = manifest.frameTags[r - 1]!.E_Tags
      const rows = page.locator('[data-part="tag-rows"] tbody tr')
      await expect(rows).toHaveCount(tags.length)
      expect((await rows.evaluateAll((els) => els.map((el) => el.getAttribute("data-tag")))).toSorted()).toEqual(tags.map((t) => t.id).toSorted())
      for (const t of tags) await expect(page.locator(`[data-tag="${t.id}"] td`).nth(1), `${t.id} on R${r}`).toHaveText(String(t.score))
    }
    const run = page.locator('[data-part="run"]')
    for (const k of ["D_Tagger", "D_Detector", "D_Device", "D_At"] as const) {
      await expect(run.locator("div").filter({ has: page.getByText(k, { exact: true }) }).locator("dd")).toHaveText(manifest.run![k])
    }
  })

  test("lists each of Leo's labels with both its names, the phrase the run boxed and its frames, at 0 when it has none", async ({ page }) => {
    const manifest = await manifestOf(page, VIEW)
    const r = 13
    await openAt(page, manifest, r)
    const counts = manifest.statLabels.filter((l) => l.L_Kind === "count")
    await expect(page.locator('[data-part="label-rows"] tbody tr')).toHaveCount(counts.length)
    for (const l of counts) {
      const own = manifest.stats.filter((s) => s.S_Label === l.L_Id)
      const cells = page.locator(`[data-part="label-rows"] [data-label="${l.L_Id}"] td`)
      await expect(cells.nth(0)).toHaveText(labelText(l))
      const { hant } = labelName(l)
      if (hant) await expect(cells.nth(0).locator('[lang="zh-Hant-HK"]')).toHaveText(hant)
      await expect(cells.nth(1)).toHaveText(manifest.run!.D_Prompts[l.L_Id]!)
      await expect(cells.nth(2), `${l.L_Id} on R${r}`).toHaveText(String(own.filter((s) => s.S_At.round === r).length))
      await expect(cells.nth(3)).toHaveText(`${new Set(own.map((s) => s.S_At.round)).size} of ${manifest.view.V_Rounds}`)
      await expect(cells.nth(4)).toHaveText(String(own.length))
    }
  })

  test("steps frames by button, slider and arrow key, keeping ?r= in step", async ({ page }) => {
    const manifest = await manifestOf(page, VIEW)
    const value = (r: number) => String(manifest.measures[0]!.G_Values[r - 1])
    const shown = page.locator(`[data-metric="${manifest.measures[0]!.G_Id}"] [data-part="value"]`)
    await openAt(page, manifest, 1)
    await expect(page.getByRole("button", { name: "Previous frame" })).toBeDisabled()
    await expect(page.locator('[data-part="frame"] img')).toHaveJSProperty("complete", true)
    expect(await page.locator('[data-part="frame"] img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)

    await page.getByRole("button", { name: "Next frame" }).click()
    await expect(page.locator('[data-part="at"]')).toHaveText(at(manifest, 2))
    await expect(shown).toHaveText(value(2))
    await expect(page).toHaveURL(/[?&]r=2(&|$)/)

    await page.getByRole("slider", { name: "Frame" }).fill(String(manifest.view.V_Rounds))
    await expect(page.locator('[data-part="at"]')).toHaveText(at(manifest, manifest.view.V_Rounds))
    await expect(page.getByRole("button", { name: "Next frame" })).toBeDisabled()

    await page.locator("h1").click()
    await page.keyboard.press("ArrowLeft")
    await expect(page.locator('[data-part="at"]')).toHaveText(at(manifest, manifest.view.V_Rounds - 1))
    await expect(shown).toHaveText(value(manifest.view.V_Rounds - 1))
    await page.reload()
    await expect(page.locator('[data-part="at"]'), "?r= reopens the frame").toHaveText(at(manifest, manifest.view.V_Rounds - 1))
  })

  test("nothing overflows sideways", async ({ page }) => {
    const manifest = await manifestOf(page, VIEW)
    await openAt(page, manifest, 13)
    const { scrollWidth, clientWidth } = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement
      return { scrollWidth, clientWidth }
    })
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
  })
})

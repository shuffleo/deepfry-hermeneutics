import { msOf, startOf, type Timeline } from "../src/model/timeline"
import { round, type Anchor } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { waitShown } from "./probes/loupe"
import { deviceOf, expectFrame, panel, showPanel, WEBKIT_DUPLICATE, withNotes } from "./probes/panel"
import { SETTLE_MS, settledOn } from "./probes/timeline"

const settleFor = (browserName: string) => SETTLE_MS[browserName === "webkit" ? "webkit" : "default"]

// Two findings the committed content does not have yet: one in two paragraphs, and one sharing n003's frame.
const TWO_PARAGRAPHS = { N_Id: "t001", N_At: "R13", N_Kind: "shown", N_Body: "The first paragraph.\n\nThe second, after a blank line." }
const SHARES_R11 = { N_Id: "t002", N_At: "R11", N_Kind: "absent", N_Body: "A second finding on frame 11." }

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`

async function setup(page: Parameters<typeof manifestOf>[0]) {
  const manifest = await manifestOf(page, VIEW)
  const tl: Timeline = timelineFor(manifest)
  const note = (id: string) => manifest.notes.find((n) => n.N_Id === id)!
  return { manifest, tl, note }
}

test.describe("@findings", () => {
  // PN9: the kit's LCD under FRAME and FINDING, one row per finding in frame order with its two-digit frame and every
  // paragraph of its text. Several findings can share a frame.
  test("lists every finding in frame order under FRAME and FINDING, with its two-digit frame and every paragraph", async ({ page, open }) => {
    const { manifest } = await setup(page)
    await withNotes(page, (notes) => [...notes, TWO_PARAGRAPHS, SHARES_R11])
    await open()
    await showPanel(page, "Notes")
    const p = panel(page)
    const head = page.locator('[data-part="findings-head"]')
    await expect(head).toHaveText(/^\s*FRAME\s*FINDING\s*$/, { useInnerText: true })

    const all = [...manifest.notes.map((n) => ({ id: n.N_Id, round: n.N_At.round, pos: n.N_At.pos, body: n.N_Body })), ...[TWO_PARAGRAPHS, SHARES_R11].map((n) => ({ id: n.N_Id, round: Number(n.N_At.slice(1)), pos: 0, body: n.N_Body }))]
    const order = all.toSorted((a, b) => a.round - b.round || a.pos - b.pos)
    const rows = p.findings.locator('[data-part="finding"]')
    await expect(rows).toHaveCount(all.length)
    expect(await rows.evaluateAll((els) => els.map((el) => el.getAttribute("data-row")))).toEqual(order.map((n) => n.id))

    for (const n of order) {
      const row = p.finding(n.id)
      await expect(row.locator('[data-part="row-frame"]'), n.id).toHaveText(String(n.round).padStart(2, "0"))
      const paragraphs = n.body.split(/\n+/)
      await expect(row.locator('[data-part="paragraph"]'), `${n.id}: every paragraph`).toHaveText(paragraphs)
    }
    const [first, second] = await p.finding(TWO_PARAGRAPHS.N_Id).locator('[data-part="paragraph"]').all()
    expect((await second!.boundingBox())!.y, "the second paragraph starts below the first").toBeGreaterThan((await first!.boundingBox())!.y + 8)
    await expect(p.finding(TWO_PARAGRAPHS.N_Id), "no kind color or area icon").not.toContainText(/shown|absent/i)
    await expect(p.findings.locator("svg, [data-kit='icon']")).toHaveCount(0)
  })

  test("prints Notes on the LCD with the spec-01 divider and row states", async ({ page, open }) => {
    await open()
    await showPanel(page, "Notes")
    const p = panel(page)
    const head = page.locator('[data-part="findings-head"]')
    await expect(head).toHaveCSS("border-bottom-style", "dashed")
    await expect(head).toHaveCSS("border-bottom-width", "1px")
    await expect(head).toHaveCSS("border-bottom-color", "rgba(20, 20, 19, 0.22)")
    await expect(head).toHaveCSS("text-shadow", "none")

    const current = p.finding("n001")
    const other = p.finding("n002")
    await expect(current).toHaveAttribute("aria-current", "true")
    await expect(current).toHaveCSS("font-weight", "600")
    await expect(current.locator('[data-part="row-text"]')).toHaveCSS("text-shadow", "rgba(20, 20, 19, 0.09) 0.25px 1px 0px")
    await expect(other).toHaveCSS("font-weight", "400")
    await expect(other.locator('[data-part="row-text"]')).toHaveCSS("text-shadow", "rgba(20, 20, 19, 0.14) 0.25px 1px 0px")
    await expect(other).toHaveCSS("transition-property", "color")
    await expect(other).toHaveCSS("transition-duration", "0.12s")
    await expect(other).toHaveCSS("color", "rgba(20, 20, 19, 0.55)")

    if (await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches)) {
      await other.hover()
      await expect(other).toHaveCSS("color", "rgb(20, 20, 19)")
      await expect(other).toHaveCSS("background-color", "rgba(20, 20, 19, 0.04)")
      await current.hover()
      await expect(current).toHaveCSS("color", rgb(DEFAULTS["look.activeRow"]))
      await expect(other).toHaveCSS("color", "rgba(20, 20, 19, 0.55)")

      await page.mouse.move(0, 0)
      await page.keyboard.press("Tab")
      await other.focus()
      await expect(other).toBeFocused()
      await expect(other).toHaveCSS("font-weight", "600")
      await expect(other).toHaveCSS("outline-width", "2px")
      await expect(other).not.toHaveAttribute("aria-current", "true")
    }

    await p.tab("Logs").click()
    await expect(p.logRow(1)).toHaveCSS("text-shadow", "none")
    await expect(p.logRow(1)).toHaveCSS("font-weight", "400")
  })

  // PN11: a tap goes to the finding's frame at once with the crossfade, a seek like a page tap.
  test("a tap on a finding seeks to its frame, alone on the stage image.fadeMs into the crossfade", async ({ page, open, browserName }, info) => {
    const { tl, note } = await setup(page)
    const n004 = note("n004")
    const e = engine(page)
    await open()
    await e.ready()
    await showPanel(page, "Notes")
    await e.reset()
    await panel(page).finding("n004").click()
    await settledOn(page, tl, n004.N_At.round, settleFor(browserName))
    await expectFrame(page, n004.N_At.round)
    const seek = (await e.transport()).find((t) => t.type === "seek")
    expect(seek, "a tap is a seek").toMatchObject({ at: startOf(tl, n004.N_At.round) })
    expect((await e.transport()).filter((t) => t.type === "scrub-start"), "no scrub").toEqual([])
    const presented = await e.presented()
    const still = presented.find((f) => f.source === "still" && f.layers.length === 1 && f.layers[0]!.round === n004.N_At.round)!
    const fading = presented.find((f) => f.source === "blend")!
    const after = presented.find((f) => f.ts >= fading.ts + DEFAULTS["image.fadeMs"])
    // A far jump can draw the thumb until the still decodes.
    expect(after, "the first frame drawn image.fadeMs into the crossfade").toMatchObject({ layers: [{ round: n004.N_At.round, weight: 1 }] })
    // As with a page tap, the time to the still is recorded for the devices to show against image.fadeMs + 50 ms, since
    // CI runners draw 1 to 30 frames a second.
    info.annotations.push({ type: "tap to still, ms", description: (still.ts - seek!.ts).toFixed(0) })
  })

  // PN10, LK12: the active finding changes exactly at its anchor, in the accent with a 12 × 2 dash at each edge, and
  // the list keeps it in view.
  test("during play the active finding changes at its anchor, in the accent with a dash at each edge", async ({ page, open, browserName }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    const { tl, note } = await setup(page)
    const [before, next] = [note("n009"), note("n010")]
    const p = panel(page)
    const timeout = settleFor(browserName)
    await open()
    await engine(page).ready()
    await showPanel(page, "Notes")
    const start: Anchor = { round: round(next.N_At.round - 1), pos: 0.5 }
    await engine(page).send({ type: "TAP", to: start.round, pos: start.pos })
    await expect.poll(() => engine(page).position(), { timeout }).toMatchObject({ tag: "paused", at: msOf(tl, start) })
    await expect(p.currentFindings).toHaveAttribute("data-row", before.N_Id, { timeout })

    await page.evaluate(() => {
      const w = window as unknown as { __rows: { row: string | null; at: number }[]; __rowsRaf: number }
      w.__rows = []
      const tick = () => {
        const el = document.querySelector('[data-part="finding"][aria-current="true"]')
        w.__rows.push({ row: el?.getAttribute("data-row") ?? null, at: window.__hkEngine!.position().at })
        w.__rowsRaf = requestAnimationFrame(tick)
      }
      tick()
    })
    await engine(page).send({ type: "PLAY" })
    await expect(p.currentFindings).toHaveAttribute("data-row", next.N_Id, { timeout })
    await engine(page).send({ type: "PAUSE" })
    const samples = await page.evaluate(() => {
      const w = window as unknown as { __rows: { row: string | null; at: number }[]; __rowsRaf: number }
      cancelAnimationFrame(w.__rowsRaf)
      return w.__rows
    })
    const anchor = msOf(tl, next.N_At)
    expect(samples.filter((s) => s.row === next.N_Id && s.at < anchor), `${next.N_Id} never lights before ${anchor} ms`).toEqual([])

    const row = p.finding(next.N_Id)
    const accent = rgb(DEFAULTS["look.activeRow"])
    await expect(row).toHaveCSS("color", accent)
    const box = (await row.boundingBox())!
    for (const side of ["::before", "::after"] as const) {
      const dash = await row.evaluate((el, side) => {
        const s = getComputedStyle(el, side)
        return { content: s.content, width: s.width, height: s.height, color: s.backgroundColor, left: s.left, right: s.right }
      }, side)
      expect(dash, `the ${side} dash`).toMatchObject({ width: "12px", height: "2px", color: accent })
      expect(dash.content).not.toBe("none")
      expect(side === "::before" ? dash.left : dash.right, `the ${side} dash sits at the row's edge`).toBe("0px")
    }
    await expect(p.finding(before.N_Id)).not.toHaveCSS("color", accent)

    const viewport = p.findings.locator("xpath=ancestor::*[@data-kit='scroll-area-viewport'][1]")
    const view = (await viewport.boundingBox())!
    expect(box.y, "PN10 keeps the active row in view").toBeGreaterThanOrEqual(view.y - 1)
    expect(box.y + box.height).toBeLessThanOrEqual(view.y + view.height + 1)
  })

  // PN9, PN10: every finding on the anchor the playhead has reached lights together.
  test("findings that share a frame light together", async ({ page, open, browserName }) => {
    const { tl } = await setup(page)
    await withNotes(page, (notes) => [...notes, SHARES_R11])
    await open()
    await engine(page).ready()
    await showPanel(page, "Notes")
    await engine(page).send({ type: "TAP", to: round(11) })
    await settledOn(page, tl, 11, settleFor(browserName))
    const p = panel(page)
    await expect(p.currentFindings).toHaveCount(2)
    expect(await p.currentFindings.evaluateAll((els) => els.map((el) => el.getAttribute("data-row")).sort())).toEqual(["n003", SHARES_R11.N_Id])
  })

  // A finding still seeks to its frame on touch; only a fine pointer opens the loupe.
  test("a finding with an area seeks, and opens a loupe on fine pointers", async ({ page, open, browserName }, info) => {
    const { tl, note } = await setup(page)
    const n003 = note("n003")
    await open()
    await engine(page).ready()
    await showPanel(page, "Notes")
    await panel(page).finding("n003").click()
    await settledOn(page, tl, n003.N_At.round, settleFor(browserName))
    if (info.project.use.hasTouch) await expect(page.locator('[data-part="loupe"]')).toHaveCount(0)
    else await waitShown(page, { x: n003.N_Area!.x, y: n003.N_Area!.y })
  })
})

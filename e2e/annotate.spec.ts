import { writeFile } from "node:fs/promises"
import path from "node:path"
import type { Page, TestInfo } from "@playwright/test"
import { nextNoteId, RUN_FIRST } from "../src/model/annotate"
import { msOf } from "../src/model/timeline"
import { round as asRound } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { annotate, committed, copied, copyContent, devServer, labelsFolder, labelsRow, notesImport, openDev } from "./probes/annotate"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { imageBox, lens, onImage, onePixel, waitHidden, waitShown } from "./probes/loupe"
import { panel, showPanel } from "./probes/panel"

// DV8's status lines, word for word from the plan.
const DRAFT = "Draft in this browser. Export to keep it."
const SAVED_NOTES = `Saved to content/${VIEW}/notes.json`
const SAVED_STATS = `Saved to content/${VIEW}/stats.json`
const DRAFT_PREFIX = "hk-maxxing:draft:"
const STALE = "deadbeef"

type NoteRow = { N_Id: string; N_At: string; N_Kind: string; N_Body: string; N_Area?: { x: number; y: number; r: number; zoom: number } }
type LabelRow = { L_Id: string; L_Name: string; L_Kind: string; L_Src: string; L_Prompt?: string; L_Color: string }
type Exported = { kind: string; view: string; base: string; notes: NoteRow[]; statLabels: LabelRow[] }

const notesFile = async () => JSON.parse(await committed("notes.json")) as { noteKinds: { K_Id: string }[]; notes: NoteRow[] }
const statsFile = async () => JSON.parse(await committed("stats.json")) as { statLabels: LabelRow[]; stats: { S_Label: string }[] }
const noteOf = async (id: string) => (await notesFile()).notes.find((n) => n.N_Id === id)!
const newNoteId = async (page: Page) => nextNoteId((await manifestOf(page, VIEW)).notes)

// DV5: Record and editing in place are the desktop's.
const desktopOnly = (info: TestInfo) => test.skip(!!info.project.use.hasTouch, "Record is for desktops (DV5)")

// The playhead parked on an anchor, as a tap on the strip would leave it.
async function parkAt(page: Page, round: number, pos = 0) {
  const at = msOf(timelineFor(await manifestOf(page, VIEW)), { round: asRound(round), pos })
  await engine(page).send({ type: "TAP", to: asRound(round), pos })
  await expect
    .poll(async () => {
      const p = await engine(page).position()
      return p.tag === "paused" && Math.abs(p.at - at) < 1
    }, { timeout: 30_000 })
    .toBe(true)
}

// The stage has drawn and the dev chunk has made the findings editable.
async function editable(page: Page) {
  await engine(page).ready()
  await expect(panel(page).finding("n001")).toHaveAttribute("aria-keyshortcuts", "E")
}

async function record(page: Page, label: string, text: string) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press("n")
  const field = page.getByRole("textbox", { name: label })
  await expect(field).toBeFocused()
  await field.fill(text)
  await field.press("Enter")
  await expect(field).toHaveCount(0)
}

const draftKeys = (page: Page) => page.evaluate((prefix) => Object.keys(localStorage).filter((k) => k.startsWith(prefix)), DRAFT_PREFIX)
const readDraft = (page: Page) =>
  page.evaluate((prefix) => {
    const key = Object.keys(localStorage).find((k) => k.startsWith(prefix))
    return key ? (JSON.parse(localStorage.getItem(key)!) as Exported) : null
  }, DRAFT_PREFIX)
const rowIds = (page: Page) => page.locator('[data-part="finding"][data-row]').evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.row!))
const byAnchor = (a: string) => {
  const m = /^R(\d+)(?:\+(0\.\d+))?$/.exec(a)!
  return Number(m[1]) + Number(m[2] ?? 0)
}

test.describe("@annotate", () => {
  test.use({ notesEnabled: true })
  test("touch profiles have no Record and no editing in place, even in developer mode", async ({ page, settings }, info) => {
    test.skip(!info.project.use.hasTouch, "the desktops show Record")
    await settings({}, { devmode: true })
    await engine(page).ready()
    await expect(annotate(page).devKey).toHaveAttribute("aria-pressed", "true")
    await page.waitForLoadState("networkidle")
    await expect(annotate(page).record).toHaveCount(0)
    await annotate(page).devKey.click()
    await showPanel(page, "Notes")
    const row = panel(page).finding("n002")
    await row.tap()
    await row.tap()
    await expect(row).not.toHaveAttribute("aria-keyshortcuts")
    await expect(annotate(page).field).toHaveCount(0)
  })

  test("a desktop shows Record only with the flag and developer mode on", async ({ page, open }, info) => {
    desktopOnly(info)
    const a = annotate(page)
    await open({ devmode: "false" })
    await engine(page).ready()
    await page.waitForLoadState("networkidle")
    await expect(a.record).toHaveCount(0)
    await expect(panel(page).finding("n001")).not.toHaveAttribute("aria-keyshortcuts")

    await open({ devmode: "true" })
    await engine(page).ready()
    const key = annotate(page).devKey
    await expect(key).toHaveAttribute("aria-pressed", "false")
    await expect(a.entrance).toBeAttached()
    await expect(a.record).toBeHidden()
    await key.click()
    await expect(a.record).toBeVisible()
    await expect(a.record).toHaveAttribute("aria-keyshortcuts", "N")
    await expect.poll(() => a.entrance.evaluate((el) => getComputedStyle(el).opacity + " " + getComputedStyle(el).scale)).toBe("1 1")
    // The 48 px round Record key follows transport in the start group.
    // Read in one frame: the cards may still be sliding aside for the pane, carrying both.
    const [box, play, toolbar, view] = await page.evaluate(() =>
      ['[data-part="record"]', '[data-part="transport-key"]', '[data-part="toolbar"]', '[data-part="toolbar"] [data-group="end"]']
        .map((s) => document.querySelector(s)!.getBoundingClientRect().toJSON() as DOMRect),
    )
    expect([box!.width, box!.height]).toEqual([48, 48])
    expect(play!.x).toBeCloseTo(toolbar!.x)
    expect(box!.left).toBeGreaterThan(play!.right)
    expect(box!.right).toBeLessThan(view!.left)
    await key.click()
    await expect(a.record).toBeHidden()
  })

  test("Record pauses, stamps R07+0.50, takes one line and keeps a draft that survives a reload", async ({ page, settings }, info) => {
    desktopOnly(info)
    const id = await newNoteId(page)
    const a = annotate(page)
    await settings({}, { devmode: true })
    await editable(page)

    // Esc cancels and Record pauses playback.
    await engine(page).send({ type: "PLAY" })
    await expect.poll(async () => (await engine(page).position()).tag).toBe("playing")
    await a.record.click()
    await expect.poll(async () => (await engine(page).position()).tag).toBe("paused")
    await expect(a.field).toBeFocused()
    await expect(a.field).toHaveAccessibleName(/^New finding at R\d\d(\+0\.\d\d)?$/)
    await a.field.press("Escape")
    await expect(a.field).toHaveCount(0)
    expect(await draftKeys(page)).toEqual([])

    await parkAt(page, 7, 0.5)
    await page.keyboard.press("n")
    const field = page.getByRole("textbox", { name: "New finding at R07+0.50" })
    await expect(field).toBeFocused()
    await field.fill("A red taxi waits\nat the kerb")
    await expect(field, "a pasted line break becomes a space").toHaveValue("A red taxi waits at the kerb")
    await field.press("Shift+Enter")
    await expect(field, "Record saves on Enter, Shift or not").toHaveCount(0)

    await expect(a.status).toContainText(DRAFT)
    await expect(a.status).toContainText(`added finding ${id}`)
    const row = panel(page).finding(id)
    await expect(row.locator('[data-part="row-frame"]')).toHaveText("07+")
    await expect(row.locator('[data-part="paragraph"]')).toHaveText(["A red taxi waits at the kerb"])
    const ids = await rowIds(page)
    expect(ids.indexOf(id), "the list stays sorted by anchor").toBe(ids.indexOf("n003") + 1)

    const keys = await draftKeys(page)
    expect(keys).toHaveLength(1)
    expect(keys[0]).toMatch(new RegExp(`^${DRAFT_PREFIX}${VIEW.replace(/\./g, "\\.")}:[0-9a-f]{8}$`))
    const draft = (await readDraft(page))!
    expect(draft.notes.find((n) => n.N_Id === id)).toEqual({ N_Id: id, N_At: "R07+0.50", N_Kind: (await notesFile()).noteKinds[0]!.K_Id, N_Body: "A red taxi waits at the kerb" })

    await page.reload()
    await engine(page).ready()
    await expect(panel(page).finding(id).locator('[data-part="paragraph"]')).toHaveText(["A red taxi waits at the kerb"])
  })

  test("Download exports the draft, and pnpm notes:import lands it and refuses a bad file", async ({ page, settings, browserName }, info) => {
    desktopOnly(info)
    const id = await newNoteId(page)
    const a = annotate(page)
    const root = await copyContent()
    await settings({}, { devmode: true })
    await editable(page)
    await parkAt(page, 7, 0.5)
    await record(page, "New finding at R07+0.50", "A red taxi waits at the kerb")
    await expect(a.status).toContainText(`added finding ${id}`)

    const [download] = await Promise.all([page.waitForEvent("download"), a.pane.getByRole("button", { name: "Download findings" }).click()])
    const name = download.suggestedFilename()
    expect(name).toMatch(new RegExp(`^${VIEW.replace(/\./g, "\\.")}\\.annotations\\.\\d{4}-\\d\\d-\\d\\d-\\d\\d-\\d\\d\\.json$`))
    await expect(a.status).toContainText(`pnpm notes:import ${name}`)
    const file = path.join(root, name)
    await download.saveAs(file)

    const landed = await notesImport(root, file)
    expect(landed.code, landed.stderr).toBe(0)
    expect(landed.stdout).toBe(`content/${VIEW}/notes.json:\n- added finding ${id}\ncontent/${VIEW}/stats.json already matches.\n`)
    const notes = (JSON.parse(await copied(root, "notes.json")) as { notes: NoteRow[] }).notes
    const expected = [...(await notesFile()).notes, { N_Id: id, N_At: "R07+0.50" }].sort((a, b) => byAnchor(a.N_At) - byAnchor(b.N_At))
    expect(notes.map((n) => n.N_Id)).toEqual(expected.map((n) => n.N_Id))
    expect(await copied(root, "stats.json")).toBe(await committed("stats.json"))

    const landedText = await copied(root, "notes.json")
    const bad = path.join(root, "bad.json")
    await writeFile(bad, JSON.stringify({ kind: "hk-maxxing.annotations", schema: 1, view: VIEW, base: "x", notes: [{ N_Id: "n001", N_At: "R999", N_Kind: "shown", N_Body: "x" }], statLabels: [] }))
    const refused = await notesImport(root, bad)
    expect(refused.code).toBe(1)
    expect(refused.stdout + refused.stderr).toContain("nothing changed")
    expect(await copied(root, "notes.json"), "a refused file writes nothing").toBe(landedText)

    if (browserName === "chromium") {
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
      await a.pane.getByRole("button", { name: "Copy findings" }).click()
      await expect(a.status).toContainText(`Copied ${(await notesFile()).notes.length + 1} findings and ${(await statsFile()).statLabels.length} labels.`)
      const copiedText = JSON.parse(await page.evaluate(() => navigator.clipboard.readText())) as Exported
      expect(copiedText.notes.map((n) => n.N_Id)).toContain(id)
    }
  })

  test("a double click edits a finding in place: Shift+Enter adds a paragraph, Esc cancels, Enter saves", async ({ page, settings }, info) => {
    desktopOnly(info)
    const a = annotate(page)
    const body = (await noteOf("n001")).N_Body
    await settings({}, { devmode: true })
    await editable(page)

    const row = panel(page).finding("n001")
    await expect(row).toHaveAttribute("aria-keyshortcuts", "E")
    await row.dblclick()
    const field = page.getByRole("textbox", { name: "Finding at R01" })
    await expect(field).toBeFocused()
    await expect(field).toHaveValue(body)
    await page.keyboard.press("Shift+Enter")
    await page.keyboard.type("Second paragraph")
    await expect(field).toHaveValue(`${body}\nSecond paragraph`)
    await page.keyboard.press("Escape")
    await expect(field).toHaveCount(0)
    await expect(row.locator('[data-part="paragraph"]')).toHaveText([body])
    expect(await draftKeys(page), "Esc saves nothing").toEqual([])

    // E opens the focused finding, the keyboard's double click.
    await row.focus()
    await page.keyboard.press("e")
    await expect(field).toBeFocused()
    await page.keyboard.press("Shift+Enter")
    await page.keyboard.type("Second paragraph")
    await page.keyboard.press("Enter")
    await expect(field).toHaveCount(0)
    await expect(a.status).toContainText("changed finding n001")
    await expect(row.locator('[data-part="paragraph"]')).toHaveText([body, "Second paragraph"])
    expect((await readDraft(page))!.notes.find((n) => n.N_Id === "n001")!.N_Body).toBe(`${body}\n\nSecond paragraph`)

    // Editing keeps the paragraphs a finding has.
    await row.dblclick()
    await expect(field).toHaveValue(`${body}\nSecond paragraph`)
    await page.keyboard.press("Escape")
  })

  test("Mark area saves N_Area in frame units where the loupe was placed, and Clear area removes it", async ({ page, settings, browserName }, info) => {
    desktopOnly(info)
    test.slow(browserName === "webkit", "WebKit draws the stage in software here")
    const a = annotate(page)
    const id = "n004"
    await settings({}, { devmode: true })
    await editable(page)

    await panel(page).finding(id).dblclick()
    await expect(a.field).toBeFocused()
    await a.tool("Mark area").click()
    await expect(a.tool("Mark area")).toHaveAttribute("aria-pressed", "true")
    await expect(a.areaAction("Done")).toBeDisabled()
    const b = await imageBox(page)
    const spot = { x: 0.25, y: 0.4 }
    const at = onImage(b, spot)
    await page.mouse.click(at.x, at.y)
    await waitShown(page, spot, onePixel(b))
    await a.areaAction("Done").click()
    await expect(a.status).toContainText(`changed finding ${id}`)

    const area = (await readDraft(page))!.notes.find((n) => n.N_Id === id)!.N_Area!
    expect(Math.abs(area.x - spot.x)).toBeLessThanOrEqual(onePixel(b) + 1e-4)
    expect(Math.abs(area.y - spot.y)).toBeLessThanOrEqual(onePixel(b) + 1e-4)
    expect(area.r).toBe(DEFAULTS["loupe.radius"])
    expect(area.zoom).toBe(DEFAULTS["loupe.zoom"])
    // The finding now opens the loupe on its area, as a viewer's tap will.
    await waitShown(page, { x: area.x, y: area.y })

    await a.tool("Mark area").click()
    await a.areaAction("Clear area").click()
    await waitHidden(page)
    await expect.poll(async () => (await readDraft(page))!.notes.find((n) => n.N_Id === id)!.N_Area).toBeUndefined()
  })

  test("Delete asks for a second press, and the list stays sorted by anchor", async ({ page, settings }, info) => {
    desktopOnly(info)
    const a = annotate(page)
    await settings({}, { devmode: true })
    await editable(page)

    await panel(page).finding("n004").dblclick()
    await a.tool("Delete finding").click()
    await expect(a.fieldStatus).toContainText("Press Delete again")
    await expect(panel(page).finding("n004")).toHaveCount(1)
    await a.tool("Delete: press again to confirm").click()
    await expect(a.status).toContainText("removed finding n004")
    await expect(panel(page).finding("n004")).toHaveCount(0)
    const ids = await rowIds(page)
    const anchors = (await notesFile()).notes.filter((n) => n.N_Id !== "n004")
    expect(ids).toEqual([...anchors].sort((x, y) => byAnchor(x.N_At) - byAnchor(y.N_At)).map((n) => n.N_Id))
  })

  // The build refuses a count label missing from the run's D_Prompts or whose L_Prompt has changed since, and the
  // site's boxes are the review of that run (analysis/ground/README.md), so only a name or a color lands at once.
  test("the Labels folder saves a new name at once, and refuses a new label, a new phrase and a deletion until the run has boxed them", async ({ page, settings }, info) => {
    desktopOnly(info)
    const a = annotate(page)
    const stats = await statsFile()
    const lion = stats.statLabels.find((l) => l.L_Id === "lion-dance")!
    const boxes = stats.stats.filter((s) => s.S_Label === "lion-dance").length
    const ids = stats.statLabels.map((l) => l.L_Id)
    await settings({}, { devmode: true })
    await editable(page)

    const title = a.labels.locator(".tp-rotv_b")
    await expect(title).toHaveText(`Labels (${stats.statLabels.length})`)
    await title.click()
    await labelsFolder(page, lion.L_Name).locator("> .tp-fldv_b").click()
    await labelsRow(page, lion.L_Name, "Name").locator("input").fill("Lion dance 舞獅")
    await labelsRow(page, lion.L_Name, "Name").locator("input").press("Tab")
    await expect(a.status).toContainText("changed label lion-dance")
    expect((await readDraft(page))!.statLabels.find((l) => l.L_Id === "lion-dance")).toMatchObject({ L_Name: "Lion dance 舞獅", L_Prompt: lion.L_Prompt })

    const phrase = labelsRow(page, "Lion dance 舞獅", "Phrase").locator("input")
    await phrase.fill("lion dancers")
    await phrase.press("Tab")
    await expect(a.status).toContainText(RUN_FIRST)
    await expect(a.status).toContainText("lion-dance")
    await expect(phrase, "a refused phrase goes back to the run's").toHaveValue(lion.L_Prompt!)

    await labelsFolder(page, "New label").locator("> .tp-fldv_b").click()
    await labelsRow(page, "New label", "Name").locator("input").fill("Red taxi")
    await labelsRow(page, "New label", "Name").locator("input").press("Tab")
    await labelsFolder(page, "New label").getByRole("button", { name: "Add label" }).click()
    await expect(a.status).toContainText(RUN_FIRST)
    await expect(a.status).toContainText("red-taxi")
    await expect(title).toHaveText(`Labels (${stats.statLabels.length})`)

    const folder = labelsFolder(page, "Lion dance 舞獅")
    await folder.getByRole("button", { name: `Delete it and its ${boxes} boxes` }).click()
    await expect(folder.getByRole("button", { name: `Press again to delete ${boxes} boxes` })).toBeVisible()
    await folder.getByRole("button", { name: `Press again to delete ${boxes} boxes` }).click()
    await expect(a.status).toContainText(RUN_FIRST)
    await expect(folder.getByRole("button", { name: `Delete it and its ${boxes} boxes` })).toBeVisible()
    expect((await readDraft(page))!.statLabels.map((l) => l.L_Id), "the draft holds nothing that cannot land").toEqual(ids)
  })

  for (const choice of ["Keep the draft", "Discard it"] as const) {
    test(`a draft from an earlier commit shows both counts: ${choice}`, async ({ page, settings }, info) => {
      desktopOnly(info)
      const a = annotate(page)
      const notes = await notesFile()
      const stats = await statsFile()
      const draft = {
        kind: "hk-maxxing.annotations",
        schema: 1,
        view: VIEW,
        base: STALE,
        savedAt: "2026-12-01T02:00:00.000Z",
        noteKinds: notes.noteKinds,
        notes: notes.notes.filter((n) => n.N_Id !== "n010"),
        statLabels: stats.statLabels,
      }
      await page.addInitScript(
        ({ key, text }) => {
          if (sessionStorage.getItem("hk-maxxing:e2e-stale")) return
          sessionStorage.setItem("hk-maxxing:e2e-stale", "1")
          localStorage.setItem(key, text)
        },
        { key: `${DRAFT_PREFIX}${VIEW}:${STALE}`, text: JSON.stringify(draft) },
      )
      await settings({}, { devmode: true })
      await editable(page)

      const offer = page.getByRole("group", { name: "A draft from an earlier commit" })
      await expect(offer).toContainText(`The draft has ${notes.notes.length - 1} findings and ${stats.statLabels.length} labels; the commit has ${notes.notes.length} findings and ${stats.statLabels.length} labels.`)
      await expect(panel(page).finding("n010"), "a stale draft is not applied").toHaveCount(1)
      await offer.getByRole("button", { name: choice }).click()
      await expect(offer).toHaveCount(0)
      const kept = choice === "Keep the draft"
      if (kept) await expect(a.status).toContainText(DRAFT)
      await expect(panel(page).finding("n010")).toHaveCount(kept ? 0 : 1)
      const keys = await draftKeys(page)
      expect(keys).not.toContain(`${DRAFT_PREFIX}${VIEW}:${STALE}`)
      expect(keys).toHaveLength(kept ? 1 : 0)

      await page.reload()
      await engine(page).ready()
      await expect(panel(page).finding("n001")).toBeVisible()
      await expect(offer).toHaveCount(0)
      await expect(panel(page).finding("n010")).toHaveCount(kept ? 0 : 1)
    })
  }

  // What viewers see: a finding with an area opens the loupe there at its size and zoom, on fine pointers, and play
  // takes it away. No area icon marks it.
  test("a viewer's tap on a finding with an area shows the loupe there, and play takes it away", async ({ page, open }, info) => {
    const n003 = await noteOf("n003")
    const area = n003.N_Area!
    await open()
    await engine(page).ready()
    await showPanel(page, "Notes")
    const row = panel(page).finding("n003")
    await expect(row.locator("svg")).toHaveCount(0)
    if (info.project.use.hasTouch) {
      await row.tap()
      await expect(page.getByRole("slider", { name: "Frames" })).toHaveAttribute("aria-valuenow", "11")
      await expect(page.locator('[data-part="loupe"]')).toHaveCount(0)
      return
    }
    await row.click()
    await waitShown(page, { x: area.x, y: area.y })
    const l = (await lens(page))!
    expect(l.r).toBeCloseTo(area.r, 6)
    expect(l.zoom).toBeCloseTo(area.zoom, 6)
    await engine(page).send({ type: "PLAY" })
    await waitHidden(page)
    await engine(page).send({ type: "PAUSE" })
  })
})

// DV8 under pnpm dev: saves go through dev-write.ts into the content files. One dev server, on a copy of the content,
// on desktop Chromium.
test.describe("@annotate under pnpm dev", () => {
  test.use({ notesEnabled: true })
  test.describe.configure({ mode: "serial" })
  let root = ""
  let server: Awaited<ReturnType<typeof devServer>> | null = null

  test.beforeAll(async ({}, info) => {
    test.skip(info.project.name !== "desktop-chromium", "one dev server, on desktop Chromium")
    test.setTimeout(120_000)
    root = await copyContent()
    server = await devServer(root)
  })
  test.afterAll(async () => {
    await server?.stop()
  })
  test.beforeEach(() => test.setTimeout(120_000))

  test("Record writes notes.json in run.py's layout and reads it back after a reload", async ({ page }) => {
    const a = annotate(page)
    await openDev(page, server!.url)
    await editable(page)
    const id = await newNoteId(page)
    await expect(a.pane).toContainText(`Saves rewrite content/${VIEW}/notes.json`)
    await parkAt(page, 7, 0.5)
    await record(page, "New finding at R07+0.50", "A red taxi waits at the kerb")
    await expect(a.status).toContainText(SAVED_NOTES)
    await expect(a.status).toContainText(`added finding ${id}`)

    const before = await committed("notes.json")
    const previous = before.split("\n").find((l) => l.includes('"N_Id":"n003"'))!
    const line = `    {"N_Id":"${id}","N_At":"R07+0.50","N_Kind":"shown","N_Body":"A red taxi waits at the kerb"},`
    await expect.poll(() => copied(root, "notes.json")).toBe(before.replace(`${previous}\n`, `${previous}\n${line}\n`))
    expect(await draftKeys(page), "pnpm dev keeps no draft").toEqual([])

    await page.reload()
    await engine(page).ready()
    await expect(panel(page).finding(id).locator('[data-part="paragraph"]')).toHaveText(["A red taxi waits at the kerb"])
  })

  test("a renamed label rewrites only its name in stats.json, every box's line and every other label left alone", async ({ page }) => {
    const a = annotate(page)
    const lion = (await statsFile()).statLabels.find((l) => l.L_Id === "lion-dance")!
    await openDev(page, server!.url)
    await editable(page)
    await a.labels.locator(".tp-rotv_b").click()
    await labelsFolder(page, lion.L_Name).locator("> .tp-fldv_b").click()
    await labelsRow(page, lion.L_Name, "Name").locator("input").fill("Lion dance 舞獅")
    await labelsRow(page, lion.L_Name, "Name").locator("input").press("Tab")
    await expect(a.status).toContainText(SAVED_STATS)
    await expect(a.status).toContainText("changed label lion-dance")

    const before = await committed("stats.json")
    const name = (s: string) => `"L_Name": ${JSON.stringify(s)}`
    expect(before.split(name(lion.L_Name))).toHaveLength(2)
    await expect.poll(() => copied(root, "stats.json")).toBe(before.replace(name(lion.L_Name), name("Lion dance 舞獅")))
  })

  test("@interrupt an edit cancelled mid-save leaves the file and the row as they were", async ({ page }) => {
    const a = annotate(page)
    await openDev(page, server!.url)
    await editable(page)
    const before = await copied(root, "notes.json")
    const body = (await noteOf("n001")).N_Body
    let release = () => {}
    const held = new Promise<void>((r) => (release = r))
    let posts = 0
    await page.route("**/__dev/notes", async (route) => {
      posts++
      if (posts === 1) await held
      await route.continue()
    })

    const row = panel(page).finding("n001")
    await row.dblclick()
    await expect(a.field).toBeFocused()
    await page.keyboard.press("Shift+Enter")
    await page.keyboard.type("Cancelled")
    await page.keyboard.press("Enter")
    await expect(a.fieldStatus).toHaveText("Saving…")
    await expect(a.field).toHaveAttribute("readonly", "")
    await page.keyboard.press("Escape")
    await expect(a.field).toHaveCount(0)
    await expect(row.locator('[data-part="paragraph"]')).toHaveText([body])

    // From here on the row must never show the cancelled text, not even between the two saves.
    await page.evaluate(() => {
      const w = window as unknown as { __seen: string[] }
      w.__seen = []
      new MutationObserver(() => {
        const t = document.querySelector('[data-part="finding"][data-row="n001"]')?.textContent ?? ""
        w.__seen.push(t)
      }).observe(document.querySelector('[data-part="finding-list"]')!, { subtree: true, childList: true, characterData: true })
    })
    release()
    await expect.poll(() => posts).toBe(2)
    await expect(a.status).toContainText(SAVED_NOTES)
    await expect.poll(() => copied(root, "notes.json")).toBe(before)
    await expect(row.locator('[data-part="paragraph"]')).toHaveText([body])
    const seen = await page.evaluate(() => (window as unknown as { __seen: string[] }).__seen)
    expect(seen.filter((t) => t.includes("Cancelled"))).toEqual([])
  })
})

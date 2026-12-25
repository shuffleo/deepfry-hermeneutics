import { execFile } from "node:child_process"
import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import * as v from "valibot"
import { beforeEach, describe, expect, it } from "vitest"
import { parseAnchor } from "../../src/model/anchor"
import { EXPORT_KIND, exportText, noteRow as row, notesFileText, rawRows, statsFileText } from "../../src/model/files"
import { ContentNotesS, ContentStatsS } from "../../src/model/schema"
import type { Note, StatLabel } from "../../src/model/types"
import { formatLanded, land, landExport, LandError, readAnnotations } from "./annotate"
import { CONTENT_DIR, ROOT } from "./paths"

const VIEW = "hk.nano-banana-pro"
let root: string
const file = (name: string) => path.join(root, VIEW, name)
const read = async (name: string) => JSON.parse(await readFile(file(name), "utf8"))
const notesOf = async () => v.parse(ContentNotesS, await read("notes.json"))
const statsOf = async () => v.parse(ContentStatsS, await read("stats.json"))

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "annotate-"))
  await cp(path.join(CONTENT_DIR, VIEW), path.join(root, VIEW), { recursive: true })
  await cp(path.join(CONTENT_DIR, "metrics.json"), path.join(root, "metrics.json"))
})

async function refused(p: Promise<unknown>): Promise<string[]> {
  const err = await p.then(() => null, (e: unknown) => e)
  expect(err).toBeInstanceOf(LandError)
  return (err as LandError).issues
}

describe("the files' layout", () => {
  it("writes the committed notes.json and stats.json back byte for byte", async () => {
    const notes = await notesOf()
    expect(notesFileText(notes.noteKinds, notes.notes)).toBe(await readFile(file("notes.json"), "utf8"))
    const text = await readFile(file("stats.json"), "utf8")
    expect(statsFileText((await statsOf()).statLabels, rawRows(text, "stats")!)).toBe(text)
  })
})

describe("landing findings", () => {
  it("rewrites notes.json in its layout and lists added, changed and removed findings", async () => {
    const { noteKinds, notes } = await notesOf()
    const added: Note = { N_Id: "test-note", N_At: parseAnchor("R03+0.50"), N_Kind: "shown", N_Body: "Two paragraphs.\n\nThe second." }
    const [first, second, edited, removed, ...rest] = notes
    const next = [first!, second!, added, { ...edited!, N_Body: "Edited" }, ...rest]
    const landed = await land(root, VIEW, { notes: next.map(row) })
    expect(landed).toEqual([{ path: `content/${VIEW}/notes.json`, changes: ["added finding test-note", `changed finding ${edited!.N_Id}`, `removed finding ${removed!.N_Id}`] }])
    expect(await readFile(file("notes.json"), "utf8")).toBe(notesFileText(noteKinds, next))
  })

  it("writes nothing when the parser refuses, and says why", async () => {
    const before = await readFile(file("notes.json"), "utf8")
    const { notes } = await notesOf()
    const nextRound = Number((await read("view.json")).V_Rounds) + 1
    const bad = [...notes.map(row), { N_Id: "test-note", N_At: `R${nextRound}`, N_Kind: "shown", N_Body: "x", N_Area: { x: 0.5, y: 0.5, r: 0.9, zoom: 2 } }]
    const issues = await refused(land(root, VIEW, { notes: bad }))
    expect(issues.join("\n")).toContain(`R${nextRound}`)
    expect(issues.join("\n")).toMatch(/N_Area/)
    expect(await readFile(file("notes.json"), "utf8")).toBe(before)
  })

  it("refuses two findings with one id", async () => {
    const { notes } = await notesOf()
    expect((await refused(land(root, VIEW, { notes: [...notes, notes[0]!].map(row) }))).join("\n")).toMatch(/n001/)
  })

  it("only writes inside the content folder, for a view that exists", async () => {
    for (const view of ["../src", "hk.nano-banana-pro/../..", "/etc", "missing.view", 7]) await refused(land(root, view, { notes: [] }))
  })

  it("reads back what it wrote", async () => {
    const { notes } = await notesOf()
    await land(root, VIEW, { notes: notes.slice(1).map(row) })
    expect((await readAnnotations(root, VIEW)).notes.map((n) => n.N_Id)).toEqual(notes.slice(1).map((n) => n.N_Id))
  })
})

describe("landing labels", () => {
  const taxi: StatLabel = { L_Id: "red-taxi", L_Name: "Red taxi", L_Kind: "count", L_Src: "hand", L_Prompt: "red taxi", L_Color: "#e5484d" }

  it("lands a new name and color and leaves every box's line alone", async () => {
    const { statLabels } = await statsOf()
    const rows = rawRows(await readFile(file("stats.json"), "utf8"), "stats")!
    const next = statLabels.map((l) => (l.L_Id === "lion-dance" ? { ...l, L_Name: "Lion dance", L_Color: "#000000" } : l))
    const landed = await land(root, VIEW, { statLabels: next })
    expect(landed).toEqual([{ path: `content/${VIEW}/stats.json`, changes: ["changed label lion-dance"] }])
    expect(await readFile(file("stats.json"), "utf8")).toBe(statsFileText(next, rows))
  })

  // The build refuses a count label missing from the run's D_Prompts or whose L_Prompt has changed since, and the
  // site's boxes are the review of that run (analysis/ground/README.md).
  it("refuses a new label, a new phrase or a deletion until the run has boxed it, and writes nothing", async () => {
    const before = await readFile(file("stats.json"), "utf8")
    const { statLabels } = await statsOf()
    const cases: [StatLabel[], RegExp][] = [
      [[...statLabels, taxi], /red-taxi.*pnpm analysis:ground/],
      [statLabels.map((l) => (l.L_Id === "lion-dance" ? { ...l, L_Prompt: "lion dancers" } : l)), /lion-dance.*pnpm analysis:ground/],
      [statLabels.filter((l) => l.L_Id !== "lion-dance"), /lion-dance/],
    ]
    for (const [next, why] of cases) expect((await refused(land(root, VIEW, { statLabels: next }))).join("\n")).toMatch(why)
    expect(await readFile(file("stats.json"), "utf8")).toBe(before)
  })

  it("refuses a label the parser would, such as one with no phrase", async () => {
    const { statLabels } = await statsOf()
    const { L_Prompt: _, ...noPhrase } = taxi
    expect((await refused(land(root, VIEW, { statLabels: [...statLabels, noPhrase] }))).join("\n")).toMatch(/red-taxi/)
  })
})

describe("pnpm notes:import", () => {
  const exported = async (edit: (n: Note[], l: StatLabel[]) => [Note[], StatLabel[]]) => {
    const { noteKinds, notes } = await notesOf()
    const [n, l] = edit(notes, (await statsOf()).statLabels)
    return exportText({ view: VIEW, base: "00000000", savedAt: "2026-12-15T12:00:00.000Z", noteKinds, notes: n, statLabels: l })
  }

  it("rejects a file that is not an export, and changes nothing", async () => {
    const before = await readFile(file("notes.json"), "utf8")
    expect((await refused(landExport(root, "{"))).join()).toMatch(/^not JSON/)
    expect((await refused(landExport(root, JSON.stringify({ kind: "settings", schema: 1 })))).join("\n")).toMatch(new RegExp(EXPORT_KIND))
    expect(await readFile(file("notes.json"), "utf8")).toBe(before)
  })

  it("prints added, changed and removed findings and changed labels", async () => {
    const text = await exported((notes, labels) => [
      [{ ...notes[0]!, N_Body: "Edited" }, ...notes.slice(2), { N_Id: "test-note", N_At: parseAnchor("R365"), N_Kind: "absent", N_Body: "New" }],
      [{ ...labels[0]!, L_Color: "#000000" }, ...labels.slice(1)],
    ])
    expect(formatLanded(await landExport(root, text))).toEqual([
      `content/${VIEW}/notes.json:`,
      "- added finding test-note",
      "- changed finding n001",
      "- removed finding n002",
      `content/${VIEW}/stats.json:`,
      "- changed label neon-sign",
    ])
  })

  it("lands nothing from an export whose labels wait for the run, its findings included", async () => {
    const before = { notes: await readFile(file("notes.json"), "utf8"), stats: await readFile(file("stats.json"), "utf8") }
    const text = await exported((notes, labels) => [notes.slice(1), labels.filter((l) => l.L_Id !== "lion-dance")])
    expect((await refused(landExport(root, text))).join("\n")).toMatch(/lion-dance/)
    expect(await readFile(file("notes.json"), "utf8")).toBe(before.notes)
    expect(await readFile(file("stats.json"), "utf8")).toBe(before.stats)
  })

  it("runs from the command line, exiting 1 on a bad file", async () => {
    const run = promisify(execFile)
    const script = path.join(ROOT, "scripts/notes-import.ts")
    const args = ["--import", "tsx", script]
    const env = { ...process.env, HK_CONTENT_DIR: root }
    const good = path.join(root, "good.json")
    await writeFile(good, await exported((notes, labels) => [notes.slice(1), labels]))
    const { stdout } = await run(process.execPath, [...args, good], { env })
    expect(stdout).toBe(`content/${VIEW}/notes.json:\n- removed finding n001\ncontent/${VIEW}/stats.json already matches.\n`)

    const bad = path.join(root, "bad.json")
    await writeFile(bad, "{}")
    const err = await run(process.execPath, [...args, bad], { env }).then(() => null, (e: { code: number; stderr: string }) => e)
    expect(err?.code).toBe(1)
    expect(err?.stderr).toMatch(/nothing changed/)
  }, 30_000)
})

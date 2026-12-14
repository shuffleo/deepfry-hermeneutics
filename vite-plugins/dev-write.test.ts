import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { beforeEach, describe, expect, it } from "vitest"
import { DEFAULTS, defaultsFileText, formatChange, diffSettings } from "../src/settings/file"
import { CONTENT_DIR } from "../scripts/media/paths"
import { saveAnnotations, saveDefaults } from "./dev-write"

let file: string

beforeEach(async () => {
  file = path.join(await mkdtemp(path.join(os.tmpdir(), "dev-write-")), "defaults.json")
  await writeFile(file, defaultsFileText(DEFAULTS))
})

describe("saveDefaults", () => {
  it("rewrites the defaults and lists each change", async () => {
    const reply = await saveDefaults(JSON.stringify({ schema: 1, values: { "look.keyL": 0.5 } }), file)
    const after = { ...DEFAULTS, "look.keyL": 0.5 }
    expect(reply).toEqual({ status: 200, body: { ok: true, changes: diffSettings(DEFAULTS, after).map(formatChange) } })
    expect(await readFile(file, "utf8")).toBe(defaultsFileText(after))
  })

  it("leaves the file alone and lists every error", async () => {
    const reply = await saveDefaults(JSON.stringify({ schema: 1, values: { "look.keyL": 5, "look.nope": 1 } }), file)
    expect(reply.status).toBe(400)
    expect(reply.body.ok).toBe(false)
    expect(!reply.body.ok && reply.body.errors).toHaveLength(2)
    expect(await readFile(file, "utf8")).toBe(defaultsFileText(DEFAULTS))
  })

  it("refuses text that is not JSON", async () => {
    const reply = await saveDefaults("{", file)
    expect(reply.status).toBe(400)
    expect(!reply.body.ok && reply.body.errors[0]).toMatch(/^not JSON/)
  })
})

describe("saveAnnotations", () => {
  const VIEW = "hk.nano-banana-pro"
  let root: string
  const notesFile = () => path.join(root, VIEW, "notes.json")

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), "dev-write-content-"))
    await cp(path.join(CONTENT_DIR, VIEW), path.join(root, VIEW), { recursive: true })
    await cp(path.join(CONTENT_DIR, "metrics.json"), path.join(root, "metrics.json"))
  })

  it("rewrites the view's notes.json and names it", async () => {
    const { notes } = JSON.parse(await readFile(notesFile(), "utf8"))
    const reply = await saveAnnotations(JSON.stringify({ view: VIEW, notes: notes.slice(1) }), "notes", root)
    expect(reply).toEqual({ status: 200, body: { ok: true, path: `content/${VIEW}/notes.json`, changes: ["removed finding n001"] } })
    expect(JSON.parse(await readFile(notesFile(), "utf8")).notes).toEqual(notes.slice(1))
  })

  it("writes only the field its route takes, and only after the parser passes", async () => {
    const before = await readFile(notesFile(), "utf8")
    expect((await saveAnnotations(JSON.stringify({ view: VIEW, statLabels: [] }), "notes", root)).status).toBe(400)
    expect((await saveAnnotations(JSON.stringify({ view: VIEW, notes: [{ N_Id: "x" }] }), "notes", root)).status).toBe(400)
    expect((await saveAnnotations(JSON.stringify({ view: "../..", notes: [] }), "notes", root)).status).toBe(400)
    expect((await saveAnnotations("[", "notes", root)).status).toBe(400)
    expect(await readFile(notesFile(), "utf8")).toBe(before)
  })
})

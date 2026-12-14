import { mkdtemp, readFile, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { beforeEach, describe, expect, it } from "vitest"
import { DEFAULTS, defaultsFileText, formatChange, diffSettings } from "../src/settings/file"
import { saveDefaults } from "./dev-write"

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

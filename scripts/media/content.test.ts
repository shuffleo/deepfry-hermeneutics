// @vitest-environment node
import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import { describe, expect, it } from "vitest"
import { formatAnchor } from "../../src/model/anchor"
import { publishedFrames } from "./catalog"
import { loadContent, masterPaths, requireCurrentTaxonomy } from "./content"
import { sha256File } from "./hash"

describe("loadContent", () => {
  it("loads hk.nano-banana-pro with a locked run tagged on the original stills", async () => {
    const content = await loadContent("hk.nano-banana-pro")
    const masters = masterPaths(content)
    const catalog = process.env.HKM_MEDIA_CATALOG === "1" ? await publishedFrames(content) : null
    expect(content.frameTags).toHaveLength(content.view.V_ReviewedRounds ?? masters.length)
    for (const [i, e] of content.frameTags.entries()) {
      expect(e.E_Hash, formatAnchor(e.E_At)).toBe(catalog ? catalog[i]!.F_Hash : await sha256File(masters[i]!))
    }
  })

  it("requires every active tag, with its edited names and category, on a current run", async () => {
    const legacy = await loadContent("hk.nano-banana-pro")
    const text = await readFile(new URL("../../content/keyword-taxonomy.json", import.meta.url), "utf8")
    const taxonomy = JSON.parse(text)
    const hash = createHash("sha256").update(text).digest("hex")
    const statLabels = taxonomy.tags.map((t: { id: string; en: string; zh: string; category: string; prompt: string }) => ({
      L_Id: t.id, L_Name: t.en, L_NameHant: t.zh, L_Category: t.category, L_Prompt: t.prompt,
      L_Src: "hand" as const, L_Kind: "count" as const, L_Color: "#fff",
    }))
    const content = { ...legacy, run: { ...legacy.run!, D_Taxonomy: hash }, statLabels }
    expect(() => requireCurrentTaxonomy(content, text)).not.toThrow()
    expect(() => requireCurrentTaxonomy(content, text + "\n")).toThrow(/current keyword taxonomy/)
    expect(() => requireCurrentTaxonomy({ ...content, statLabels: statLabels.slice(1) }, text)).toThrow(/current keyword taxonomy/)
    expect(() => requireCurrentTaxonomy({ ...content, statLabels: [{ ...statLabels[0], L_Category: "retired" }, ...statLabels.slice(1)] }, text)).toThrow(/current keyword taxonomy/)
  })
})

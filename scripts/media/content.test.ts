// @vitest-environment node
import { describe, expect, it } from "vitest"
import { formatAnchor } from "../../src/model/anchor"
import { loadContent, masterPaths } from "./content"
import { sha256File } from "./hash"

describe("loadContent", () => {
  it("loads hk.nano-banana-pro, its run at analysis/ground/models.lock.json's revisions, tagged on the committed stills", async () => {
    const content = await loadContent("hk.nano-banana-pro")
    const masters = masterPaths(content)
    expect(content.frameTags).toHaveLength(masters.length)
    for (const [i, e] of content.frameTags.entries()) expect(e.E_Hash, formatAnchor(e.E_At)).toBe(await sha256File(masters[i]!))
  })
})

import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import metricsJson from "../content/metrics.json"
import { EQUATIONS as RENDERED, GLYPHS } from "../src/app/analyzer/equations.mathml"
import { EQUATIONS } from "../src/model/equations"
import { equationsModule, OUT } from "./math"

const ids = metricsJson.metrics.map((m) => m.G_Id).sort()

describe("pnpm math", () => {
  it("has run since the LaTeX last changed", () => {
    expect(readFileSync(OUT, "utf8"), "run pnpm math").toBe(equationsModule())
  })

  it("gives every measure in content/metrics.json one display equation and a sentence for its symbols", () => {
    expect(Object.keys(EQUATIONS).sort()).toEqual(ids)
    expect(Object.keys(RENDERED).sort()).toEqual(ids)
    for (const id of ids) {
      const { display, where } = RENDERED[id]!
      expect(display.match(/<math\b/g), id).toHaveLength(1)
      expect(display, id).toContain('display="block"')
      // Each `$…$` span is one inline math element, held to the words it touches.
      const spans = (EQUATIONS[id]!.where.split("$").length - 1) / 2
      expect(where.match(/<math\b/g)?.length ?? 0, id).toBe(spans)
      expect(where.match(/<span data-nobreak>/g)?.length ?? 0, id).toBe(spans)
      expect(where, id).not.toContain('display="block"')
    }
  })

  it("puts no TeX on the page: no source, no annotation, no dollar or backslash command left in the text", () => {
    for (const [id, { display, where }] of Object.entries(RENDERED)) {
      const text = (display + where).replace(/<[^>]*>/g, "")
      expect(display + where, id).not.toContain("<annotation")
      expect(text, id).not.toMatch(/\\[a-zA-Z]+|\$/)
    }
  })

  it("sets every operator at the text's size and every accent into its letter, which WebKit draws without a math font", () => {
    for (const [id, { display, where }] of Object.entries(RENDERED)) {
      for (const mo of (display + where).match(/<mo(\s[^>]*)?>/g) ?? []) expect(mo, id).toMatch(/stretchy="false" largeop="false">$/)
      expect(display + where, id).not.toContain("<mover")
    }
    expect(GLYPHS).toContain("ŷ")
  })
})

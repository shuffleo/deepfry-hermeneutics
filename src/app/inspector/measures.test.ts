import { describe, expect, it } from "vitest"
import measures from "../../../content/hk.nano-banana-pro/measures.json"
import { DEFAULTS } from "@/settings/file"
import { registry } from "@/settings/registry"

describe("ST5's measures", () => {
  it("offers one stats.measure option per measure analysis/measure.py writes, defaulting to one of them", () => {
    const ids = measures.measures.map((m) => m.G_Id)
    expect(ids.length).toBeGreaterThan(0)
    expect([...registry["stats.measure"].options].sort()).toEqual([...ids].sort())
    expect(ids).toContain(DEFAULTS["stats.measure"])
  })

  it("gives every measure one finite value per round", () => {
    for (const m of measures.measures) {
      expect(m.G_Values, m.G_Id).toHaveLength(50)
      expect(m.G_Values.every(Number.isFinite), m.G_Id).toBe(true)
    }
  })
})

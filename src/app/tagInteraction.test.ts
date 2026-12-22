import { describe, expect, it } from "vitest"
import { createTagInteraction, tagFocus } from "./tagInteraction"

describe("linked tag focus and chart filters", () => {
  it("arbitrates transient sources without stale leave events overriding a newer focus", () => {
    const i = createTagInteraction()
    i.pin("chart", "taxi")
    i.preview("stage", "tag:building")
    expect(tagFocus(i.snapshot())).toEqual({ source: "stage", id: "building" })
    i.preview("figure", "road")
    i.clear("stage")
    expect(tagFocus(i.snapshot())?.id).toBe("road")
    i.clear("figure")
    expect(tagFocus(i.snapshot())?.id).toBe("taxi")
  })
  it("keeps plot exclusions independent of focus, resets all, and clears a hidden chart pin", () => {
    const i = createTagInteraction()
    i.pin("chart", "taxi")
    i.toggle("taxi")
    expect(i.snapshot().hidden.has("taxi")).toBe(true)
    expect(tagFocus(i.snapshot())).toBeNull()
    i.preview("figure", "taxi")
    expect(tagFocus(i.snapshot())?.id).toBe("taxi")
    i.toggle("building")
    i.toggle("taxi")
    expect([...i.snapshot().hidden]).toEqual(["building"])
    i.reset()
    expect(i.snapshot().hidden.size).toBe(0)
    expect(tagFocus(i.snapshot())).toBeNull()
  })
})

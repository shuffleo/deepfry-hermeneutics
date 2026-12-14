import { describe, expect, it } from "vitest"
import { blurLevels } from "./ListBlur"

describe("DL4's blur stack", () => {
  it("doubles from layer to layer up to delight.blurMaxPx in the strongest layer", () => {
    expect(blurLevels(16)).toEqual([0.125, 0.25, 0.5, 1, 2, 4, 8, 16])
    expect(blurLevels(4)).toEqual([0.03125, 0.0625, 0.125, 0.25, 0.5, 1, 2, 4])
  })
})

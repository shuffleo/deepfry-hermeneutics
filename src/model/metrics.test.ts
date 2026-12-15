import { describe, expect, it } from "vitest"
import metricsJson from "../../content/metrics.json"
import { registry } from "../settings/registry.ts"
import { metricsOn, shownValue } from "./metrics"
import type { MetricSpec } from "./types"

const specs = metricsJson.metrics as MetricSpec[]

describe("metricsOn", () => {
  it("gives a tab's metrics in G_Order, whatever their order in the file", () => {
    expect(metricsOn(specs.toReversed(), "decay").map((s) => s.G_Id)).toEqual(["drift", "similarity", "quality"])
    expect(metricsOn(specs, "contrast")).toEqual([])
  })
})

describe("shownValue", () => {
  it("shows Similarity as stored, SSIM with 1 identical, by default (decision 4)", () => {
    expect(registry["metrics.similarity"].default).toBe("ssim")
    expect(shownValue("similarity", 0.2818, "ssim")).toBe(0.2818)
  })

  it("shows 1 - SSIM on inverse, and leaves every other metric alone", () => {
    expect(shownValue("similarity", 0.25, "inverse")).toBe(0.75)
    expect(shownValue("similarity", 1, "inverse")).toBe(0)
    expect(shownValue("drift", 0.25, "inverse")).toBe(0.25)
  })
})

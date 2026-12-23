import { describe, expect, it } from "vitest"
import measuresJson from "../../analysis/baselines/nano-banana-50/measures.json"
import metricsJson from "../../content/metrics.json"
import { DEFAULTS } from "../settings/file.ts"
import { registry } from "../settings/registry.ts"
import { cardTitle, formatReadout, metricsOn, readoutName, readoutsOn, ruptures, screenTabs, shownValue, sideLine } from "./metrics.ts"
import type { MetricSpec } from "./types.ts"

const specs = metricsJson.metrics as MetricSpec[]
const spec = (id: string) => specs.find((m) => m.G_Id === id)!
const values = (id: string) => measuresJson.measures.find((m) => m.G_Id === id)!.G_Values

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

describe("screenTabs", () => {
  it("puts panel.third after COLOR and DECAY, CONTRAST and LOGS for four, and the box labels' COUNTS too for five", () => {
    expect(screenTabs("logs")).toEqual(["color", "decay", "logs"])
    expect(screenTabs("contrast")).toEqual(["color", "decay", "contrast"])
    expect(screenTabs("counts")).toEqual(["color", "decay", "counts"])
    expect(screenTabs("four")).toEqual(["color", "decay", "contrast", "logs"])
    expect(screenTabs("five")).toEqual(["color", "decay", "contrast", "logs", "counts"])
    // The public display uses the four measurement tabs; tags have their own display.
    expect(screenTabs(DEFAULTS["panel.third"])).toEqual(["color", "decay", "contrast", "logs"])
  })
})

describe("readoutsOn", () => {
  it("lists each tab's readouts in Figma's order", () => {
    expect(readoutsOn(specs, "color").map((m) => m.G_Name)).toEqual(["Colorfulness", "Color Harmony", "COLOR Entropy"])
    expect(readoutsOn(specs, "decay").map((m) => m.G_Name)).toEqual(["Drift", "Similarity", "Visual Quality"])
    expect(readoutsOn(specs, "contrast").map((m) => m.G_Id)).toEqual(["rmsContrast", "nearBlack", "redCast"])
  })
})

describe("formatReadout", () => {
  it("prints G_Digits decimals, and a % unit times 100", () => {
    expect(formatReadout({ G_Unit: "", G_Digits: 1 }, 52.4654)).toBe("52.5")
    expect(formatReadout({ G_Unit: "bits", G_Digits: 3 }, 2.18149)).toBe("2.181")
    expect(formatReadout({ G_Unit: "%", G_Digits: 0 }, 0.8787)).toBe("88%")
    expect(formatReadout({ G_Unit: "%", G_Digits: 1 }, 0.951)).toBe("95.1%")
    expect(formatReadout({ G_Unit: "", G_Digits: 3 }, -0.00001)).toBe("0.000")
    expect(formatReadout({ G_Unit: "%", G_Digits: 1 }, 1e-7)).toBe("0.0%")
    expect(formatReadout({ G_Unit: "", G_Digits: 3 }, 0.5225)).toBe("0.523")
  })

  it("prints the real readouts at frames 1, 13, 32 and 50", () => {
    const at = (id: string, r: number) => formatReadout(spec(id), values(id)[r - 1]!)
    expect([1, 13, 32, 50].map((r) => at("colorfulness", r))).toEqual(["52.5", "61.8", "61.3", "64.1"])
    expect([1, 13, 32, 50].map((r) => at("similarity", r))).toEqual(["1.000", "0.282", "0.104", "0.082"])
    expect([1, 13, 32, 50].map((r) => at("quality", r))).toEqual(["88%", "88%", "87%", "76%"])
    expect([1, 13, 32, 50].map((r) => at("drift", r))).toEqual(["0.000", "0.523", "0.671", "0.684"])
  })
})

describe("sideLine", () => {
  it("bolds the word a line starts with in place, and leads with it where the line doesn't", () => {
    expect(sideLine("Higher", "Higher means grainier.")).toEqual({ side: "Higher", rest: " means grainier." })
    expect(sideLine("Lower", "Lower means cleaner.")).toEqual({ side: "Lower", rest: " means cleaner." })
    expect(sideLine("Higher", "More vivid.")).toEqual({ side: "Higher", rest: ": More vivid." })
    expect(sideLine("Lower", "Lowering the floor.")).toEqual({ side: "Lower", rest: ": Lowering the floor." })
  })

  it("never says Higher or Lower twice on any measure's line", () => {
    for (const m of metricsJson.metrics) {
      for (const [side, text] of [["Higher", m.G_High], ["Lower", m.G_Low]] as const) {
        const { rest } = sideLine(side, text)
        expect(`${side}${rest}`, m.G_Id).not.toMatch(new RegExp(`^${side}\\W+${side}\\b`, "i"))
        expect(`${side}${rest}`.endsWith(text.replace(new RegExp(`^${side}`), "")), m.G_Id).toBe(true)
      }
    }
  })
})

describe("readoutName and cardTitle", () => {
  it("follow panel.names", () => {
    const bake = spec("colorfulness")
    expect(readoutName(bake, "figma")).toBe("Colorfulness")
    expect(readoutName(bake, "narrative")).toBe("Bake")
    expect(readoutName(spec("harmony"), "narrative")).toBe("Color Harmony")
    expect(readoutName(bake, "both")).toBe("Colorfulness")
    expect(cardTitle(bake, "both")).toBe("Colorfulness · Bake")
    expect(cardTitle(bake, "figma")).toBe("Colorfulness")
  })
})

describe("ruptures", () => {
  it("flags the frames whose step SSIM falls below chart.ruptureBelow", () => {
    expect(ruptures([1, 0.9, 0.2, 0.6, 0.1], 0.5)).toEqual([3, 5])
    expect(ruptures(values("stepSsim"), DEFAULTS["chart.ruptureBelow"])).toEqual([37])
    expect(ruptures(values("stepSsim"), DEFAULTS["chart.ruptureBelow"])).not.toContain(13)
  })
})

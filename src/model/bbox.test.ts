import { describe, expect, it } from "vitest"
import framesJson from "../../content/hk.nano-banana-pro/frames.json"
import measuresJson from "../../content/hk.nano-banana-pro/measures.json"
import notesJson from "../../content/hk.nano-banana-pro/notes.json"
import statsJson from "../../content/hk.nano-banana-pro/stats.json"
import tagsJson from "../../content/hk.nano-banana-pro/tags.json"
import viewJson from "../../content/hk.nano-banana-pro/view.json"
import metricsJson from "../../content/metrics.json"
import { DEFAULTS } from "../settings/file.ts"
import { registry } from "../settings/registry.ts"
import { parseContent } from "./schema.ts"
import { bboxesOn, bboxStatus, showsLabel, type BboxShow } from "./stats.ts"
import { round } from "./types.ts"

const content = parseContent({
  view: viewJson,
  frames: framesJson,
  notes: notesJson,
  stats: statsJson,
  tags: tagsJson,
  measures: measuresJson,
  metrics: metricsJson,
})
const { statLabels, stats } = content
const minConf = DEFAULTS["bbox.minConf"]
// ST2's floor before Leo lowered it, which the counts below were read at.
const ROW_FLOOR = registry["bbox.minConf"].default
const on = (r: number, show: BboxShow = "labels") => bboxesOn(statLabels, stats, round(r), show, minConf)
// The rows of stats.json and tags.json that carry a box at or above the floor, counted straight from the files.
const inFile = (file: { stats: { S_At: string; S_Box?: unknown; S_Conf?: number }[] }, r: number) =>
  file.stats.filter((e) => e.S_At === `R${String(r).padStart(2, "0")}` && e.S_Box && (e.S_Conf ?? 1) >= minConf).length

describe("showsLabel", () => {
  it("splits Leo's labels from the RAM++ tags", () => {
    expect(showsLabel({ L_Src: "hand" }, "labels")).toBe(true)
    expect(showsLabel({ L_Src: "ram" }, "labels")).toBe(false)
    expect(showsLabel({ L_Src: "ram" }, "tags")).toBe(true)
    expect(showsLabel({ L_Src: "hand" }, "tags")).toBe(false)
    expect(showsLabel({ L_Src: "hand" }, "all") && showsLabel({ L_Src: "ram" }, "all")).toBe(true)
  })
})

describe("bboxesOn", () => {
  it("draws 251 boxes of Leo's labels across the 50 frames at the row's floor, at least one on every frame", () => {
    const counts = Array.from({ length: 50 }, (_, i) => bboxesOn(statLabels, stats, round(i + 1), "labels", ROW_FLOOR).length)
    expect(counts.reduce((a, b) => a + b)).toBe(251)
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(1)
  })

  it("at Leo's floor draws every box of his labels the file holds there, frame by frame", () => {
    for (let r = 1; r <= 50; r++) expect(on(r)).toHaveLength(inFile(statsJson, r))
  })

  it("matches the files frame by frame for labels, tags and both", () => {
    for (const r of [1, 7, 13, 34, 50]) {
      expect(on(r, "labels")).toHaveLength(inFile(statsJson, r))
      expect(on(r, "tags")).toHaveLength(inFile(tagsJson, r))
      expect(on(r, "all")).toHaveLength(inFile(statsJson, r) + inFile(tagsJson, r))
    }
  })

  it("by Leo's default, draws his labels and the RAM++ tags together", () => {
    for (const r of [1, 7, 13, 34, 50]) expect(on(r, DEFAULTS["bbox.show"])).toHaveLength(inFile(statsJson, r) + inFile(tagsJson, r))
  })

  it("keeps only boxes at or above the floor", () => {
    expect(bboxesOn(statLabels, stats, round(7), "labels", 0.25).length).toBeGreaterThanOrEqual(on(7).length)
    expect(bboxesOn(statLabels, stats, round(7), "labels", 1).length).toBe(0)
  })
})

describe("bboxStatus", () => {
  it("names the frame and counts each label, in the labels' order", () => {
    const at = (r: number) => bboxesOn(statLabels, stats, round(r), "labels", ROW_FLOOR)
    expect(bboxStatus(at(7), round(7))).toBe("7 boxes on frame 7: 4 Neon 招牌, 1 Chinese characters, 2 Food delivery worker.")
    expect(bboxStatus(at(13), round(13))).toBe("4 boxes on frame 13: 2 Neon 招牌, 2 Food delivery worker.")
  })

  it("says when a frame has none", () => {
    expect(bboxStatus([], round(3))).toBe("No boxes on frame 3.")
  })
})

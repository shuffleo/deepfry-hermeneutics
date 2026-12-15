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
import { isPublicLabel } from "./labels.ts"
import { parseContent } from "./schema.ts"
import { bboxesOn, bboxStatus, showsLabel, tally, type BboxShow } from "./stats.ts"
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
const BOX_THR = tagsJson.run.D_BoxThr
const on = (r: number, show: BboxShow = "labels", floor = minConf) => bboxesOn(statLabels, stats, round(r), show, floor, BOX_THR)
type FileBox = { S_At: string; S_Box?: unknown; S_Conf?: number; S_Src: string }
// ST2, straight from the files: a detector box at or over the floor; a reviewed relabel, which has no score for its own
// label, only while the floor is at or under the run's D_BoxThr; a hand box always.
const shows = (e: FileBox, floor: number) => (e.S_Src === "gdino" ? e.S_Conf! >= floor : e.S_Src === "review" ? floor <= BOX_THR : e.S_Src === "hand")
const inFile = (file: { stats: FileBox[] }, r: number, floor = minConf) =>
  file.stats.filter((e) => e.S_At === `R${String(r).padStart(2, "0")}` && e.S_Box && shows(e, floor)).length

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
  it("draws 339 boxes of Leo's labels across the 50 frames at the row's floor, at least one on every frame", () => {
    const counts = Array.from({ length: 50 }, (_, i) => on(i + 1, "labels", ROW_FLOOR).length)
    expect(counts.reduce((a, b) => a + b)).toBe(339)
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
    expect(on(7, "labels", 0.25).length).toBeGreaterThanOrEqual(on(7).length)
    expect(on(7, "labels", 1).length).toBe(0)
  })

  it("draws a reviewed relabel at the run's threshold and drops it just over, however high its proposal scored", () => {
    const over = Math.round((BOX_THR + 0.01) * 100) / 100
    const relabels = stats.filter((s) => s.S_Src === "review")
    const lifted = relabels.filter((s) => s.S_FromConf! >= over)
    expect(lifted.length, "relabels whose proposal scored over the raised floor").toBeGreaterThan(0)
    for (const r of new Set(relabels.map((s) => s.S_At.round))) {
      const mine = new Set(relabels.filter((s) => s.S_At.round === r).map((s) => s.S_Box))
      const drawn = (floor: number) => on(r, "labels", floor).filter((d) => mine.has(d.box)).length
      expect(drawn(BOX_THR), `frame ${r} at ${BOX_THR}`).toBe(mine.size)
      expect(drawn(over), `frame ${r} at ${over}`).toBe(0)
      expect(on(r, "labels", over), `frame ${r} at ${over}`).toHaveLength(inFile(statsJson, r, over))
    }
  })
})

// PN3, ST2: COUNTS counts what BBOX draws, so the two never disagree on a frame, whatever the floor.
describe("tally and bboxesOn", () => {
  it("agree label by label on every frame, at the run's threshold, just over it and at the row's floor", () => {
    const counts = statLabels.filter((l) => l.L_Src !== "ram")
    for (const floor of [BOX_THR, Math.round((BOX_THR + 0.01) * 100) / 100, ROW_FLOOR]) {
      for (let r = 1; r <= 50; r++) {
        const t = tally(stats, round(r), floor, BOX_THR)
        const drawn = on(r, "labels", floor)
        for (const l of counts) expect(t.get(l.L_Id)?.count ?? 0, `${l.L_Id} on frame ${r} at ${floor}`).toBe(drawn.filter((d) => d.label === l).length)
      }
    }
  })
})

describe("bboxStatus", () => {
  it("names the frame and counts the displayed labels in Chinese first, in the labels' order", () => {
    const at = (r: number) => bboxesOn(statLabels.filter(isPublicLabel), stats, round(r), "labels", ROW_FLOOR, BOX_THR)
    expect(bboxStatus(at(7), round(7))).toBe("9 boxes on frame 7: 4 霓虹燈招牌 neon sign, 1 外賣員 Delivery rider, 1 小巴 Minibus, 2 燈籠 Lantern, 1 老人家 Older person.")
    expect(bboxStatus(at(13), round(13))).toBe("3 boxes on frame 13: 2 霓虹燈招牌 neon sign, 1 外賣員 Delivery rider.")
  })

  it("says when a frame has none", () => {
    expect(bboxStatus([], round(3))).toBe("No boxes on frame 3.")
  })
})

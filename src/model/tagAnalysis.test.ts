import { describe, expect, it } from "vitest"
import { fixtureRun, hkManifest } from "./fixtures.ts"
import { atRound, categoryOf, categoryFigures, chartMaximum, chartRanks, comparableRun, cumulativePath, cumulativeYAt, nearestTagLine, rankOpacity, tagDataset, tagFigures } from "./tagAnalysis.ts"
import { isReviewedTag } from "./labels.ts"
import { bboxesOn } from "./stats.ts"
import { DEFAULTS } from "../settings/file.ts"
import { parseContent } from "./schema.ts"
import taxonomy from "../../content/keyword-taxonomy.json"
import framesJson from "../../content/hk.nano-banana-pro/frames.json"
import measuresJson from "../../content/hk.nano-banana-pro/measures.json"
import notesJson from "../../content/hk.nano-banana-pro/notes.json"
import statsJson from "../../content/hk.nano-banana-pro/stats.json"
import tagsJson from "../../content/hk.nano-banana-pro/tags.json"
import viewJson from "../../content/hk.nano-banana-pro/view.json"
import metricsJson from "../../content/metrics.json"
import { round, type StatEvent, type StatLabel, type ViewManifest } from "./types.ts"

const label = (id: string, extra: Partial<StatLabel> = {}): StatLabel => ({ L_Id: id, L_Name: id, L_Kind: "count", L_Src: "hand", L_Color: "#aabbcc", ...extra })
const labels = [label("building"), label("road"), label("taxi"), label("neon-sign"), label("tag:building", { L_Kind: "tag", L_Src: "ram" }), label("chinese-chars")]
const box = (id: string, r: number, conf = 0.5): StatEvent => ({
  S_Label: id, S_At: { round: round(r), pos: 0 }, S_Box: { x: 0, y: 0, w: .1, h: .1 }, S_Src: "gdino", S_Conf: conf,
})
const source: ViewManifest = {
  ...hkManifest, statLabels: labels, run: { ...fixtureRun, D_Taxonomy: "test-taxonomy" },
  stats: [box("building", 1), box("building", 1), box("building", 2), box("road", 2), box("road", 2, .2), box("neon-sign", 3), box("taxi", 3), box("tag:building", 1), box("chinese-chars", 1), { ...box("building", 2), S_Box: undefined }],
}
const second: ViewManifest = { ...source, view: { ...source.view, V_Key: "fixture.other" as ViewManifest["view"]["V_Key"], V_Model: "other" as ViewManifest["view"]["V_Model"] }, stats: [box("building", 1), box("road", 1)] }

describe("tag analysis", () => {
  it("uses actual curated boxes and BBOX's confidence floor; accumulates rather than deduplicates", () => {
    const data = tagDataset(source, labels, .25)
    expect(data.tags.map((t) => t.label.L_Id)).toEqual(["building", "road", "taxi", "neon-sign"])
    expect(data.tags[0]!.counts.slice(0, 4)).toEqual([2, 1, 0, 0])
    expect(data.tags[0]!.cumulative.slice(0, 4)).toEqual([2, 3, 3, 3])
    expect(data.tags[0]!.total).toEqual(3)
    expect(tagFigures([data], "current", 2, null).map((f) => f.count)).toEqual([1, 1, 0, 0])
    expect(tagFigures([data], "frames", 2, null).map((f) => f.count)).toEqual([3, 1, 1, 1])
    expect(atRound(data.tags[0]!.counts, 0)).toBe(0)
  })

  it("sums each category and filters the original figures without inventing untested categories", () => {
    const data = tagDataset(source, labels, .25)
    expect(categoryFigures([data]).map((f) => [f.category.id, f.total])).toEqual([["buildings-streets", 4], ["signs-print", 1], ["transport", 1]])
    expect(tagFigures([data], "frames", 2, "buildings-streets").map((f) => [f.label.L_Id, f.count])).toEqual([["building", 3], ["road", 1]])
  })

  it("combines compatible models by tag id, preserving count totals and model-specific category figures", () => {
    expect(comparableRun(source, second)).toBe(true)
    expect(comparableRun(source, { ...second, run: fixtureRun })).toBe(false)
    expect(comparableRun(source, { ...second, run: { ...fixtureRun, D_Taxonomy: "different" } })).toBe(false)
    expect(comparableRun({ ...source, run: fixtureRun }, { ...second, run: fixtureRun })).toBe(false)
    const data = [tagDataset(source, labels, .25), tagDataset(second, labels, .25)]
    expect(categoryFigures(data)[0]).toMatchObject({ counts: [4, 2], total: 6 })
    expect(tagFigures(data, "models", 1, "buildings-streets").map((f) => f.count)).toEqual([4, 2])
  })

  it("scales to the largest visible full-sequence total, including rare tags and empty filters", () => {
    const tags = [243, 129, 81, 73, 36, 3, 1, 0].map(total => ({ total }))
    expect(chartMaximum(tags)).toBe(244)
    expect(chartMaximum(tags.slice(1))).toBe(130)
    expect(chartMaximum(tags.slice(5))).toBe(4)
    expect(chartMaximum(tags.slice(6))).toBe(2)
    expect(chartMaximum([])).toBe(2)
    expect(cumulativeYAt([0, 1, 3], .75, 4)).toBe(.5)
    expect(cumulativeYAt([0, 1, 3], .75, 2)).toBe(0)
    expect(cumulativeYAt([1], .5, 2)).toBe(.5)
  })

  it("hit-tests actual cumulative line segments in screen pixels, with a small tolerance and ranked tie-break", () => {
    const tags = chartRanks(tagDataset(source, labels, .25).tags, 2).map(({ tag }) => tag)
    const size = { width: 300, height: 100, max: 4 }
    expect(nearestTagLine(tags, size, 150, 25)?.label.L_Id).toBe("building")
    expect(nearestTagLine(tags, size, 150, 75)?.label.L_Id).toBe("road")
    expect(nearestTagLine(tags, size, 150, 50)).toBeUndefined()
    expect(nearestTagLine(tags, size, -1, 25)).toBeUndefined()
    const steep = { ...tags[0]!, cumulative: [0, 4], total: 4 }
    expect(nearestTagLine([steep], { width: 10, height: 100, max: 4 }, 5, 50)?.label.L_Id).toBe("building")
    expect(nearestTagLine([{ ...steep, cumulative: [2] }], size, 200, 50)?.label.L_Id).toBe("building")
  })

  it("keeps every observed line, ranks by cumulative counts at the playhead and uses a shared count scale", () => {
    const data = tagDataset(source, labels, .25)
    expect(chartRanks(data.tags, 1).map((r) => r.tag.label.L_Id)).toEqual(["building", "road", "taxi", "neon-sign"])
    expect(chartRanks(data.tags, 2).every((r) => r.opacity === 1)).toBe(true)
    expect(Array.from({length: 5}, (_, n) => rankOpacity(n, 10))).toEqual([1, 1, 1, 1, 1])
    expect(rankOpacity(5, 10)).toBeCloseTo(.86)
    expect(rankOpacity(9, 10)).toBeCloseTo(.3)
    expect(rankOpacity(9, 10)).toBeGreaterThanOrEqual(.3)
    expect(cumulativePath([1, 2, 4], 100, 100, 8)).toBe("M0,87.5L50,75L100,50")
    expect(cumulativePath([2], 100, 100, 4)).toBe("M0,50H100")
  })
})

describe("taxonomy / public display parity", () => {
  it("recognizes the full canonical taxonomy as reviewed counts, not comparison words", () => {
    expect(taxonomy.tags).toHaveLength(144)
    expect(new Set(taxonomy.tags.map(t => t.id)).size).toBe(taxonomy.tags.length)
    expect(taxonomy.categories).toHaveLength(11)
    expect(taxonomy.tags.map(t => t.id)).toEqual(expect.arrayContaining([
      "person", "movie-poster", "eating-at-a-stall", "phone-booth", "music-release-cover", "dense-residential-facade",
    ]))
    const canonical = taxonomy.tags.map(t => label(t.id, { L_Name: t.en, L_NameHant: t.zh, L_Category: t.category }))
    // Each target is observed once, so every category, line, sidebar label
    // and overlay label must appear with the identical count and identity.
    const all: ViewManifest = { ...hkManifest, statLabels: canonical, stats: canonical.map(t => box(t.L_Id, 1)) }
    const data = tagDataset(all, canonical, .25)
    const ids = canonical.map(l => l.L_Id).sort()
    expect(tagFigures([data], "current", 1, null).map(f => f.label.L_Id).sort()).toEqual(ids)
    expect(chartRanks(data.tags, 1).map(r => r.tag.label.L_Id).sort()).toEqual(ids)
    expect(bboxesOn(canonical.filter(isReviewedTag), all.stats, round(1), "labels", .25, all.run!.D_BoxThr).map(b => b.label.L_Id).sort()).toEqual(ids)
    expect(categoryFigures([data]).reduce((n, c) => n + c.total, 0)).toBe(taxonomy.tags.length)
    for (const entry of taxonomy.tags) expect(categoryOf(label(entry.id, { L_Category: "wrong" }))).toBe(entry.category)
  })

  it("matches every public BBOX label, sidebar count, chart series and category total across the original 50 frames", () => {
    const content = parseContent({ view: viewJson, frames: framesJson, notes: notesJson, stats: statsJson, tags: tagsJson, measures: measuresJson, metrics: metricsJson })
    const manifest: ViewManifest = { ...hkManifest, view: content.view, statLabels: content.statLabels, stats: content.stats, run: content.run }
    const curated = manifest.statLabels.filter(isReviewedTag)
    expect(DEFAULTS["bbox.show"]).toBe("labels")
    expect(curated).toHaveLength(25)
    expect(curated.filter(l => l.L_Id === "tag:person")).toHaveLength(0)
    expect(manifest.stats.some(s => s.S_Label === "tag:person" && s.S_Box)).toBe(true)
    const reviewed = manifest.view.V_ReviewedRounds ?? manifest.view.V_Rounds
    for (const floor of [DEFAULTS["bbox.minConf"], .26, .35, .5, 1]) {
      const data = tagDataset(manifest, manifest.statLabels, floor)
      expect(data.tags.every(tag => tag.cumulative.length === reviewed)).toBe(true)
      const totalFromBoxes = new Map<string, number>()
      for (let r = 1; r <= reviewed; r++) {
        const drawn = bboxesOn(curated, manifest.stats, round(r), DEFAULTS["bbox.show"], floor, manifest.run!.D_BoxThr)
        const figs = tagFigures([data], "current", r, null)
        const counts = new Map(drawn.map(d => [d.label.L_Id, 0]))
        for (const { label: l } of drawn) {
          counts.set(l.L_Id, counts.get(l.L_Id)! + 1)
          totalFromBoxes.set(l.L_Id, (totalFromBoxes.get(l.L_Id) ?? 0) + 1)
        }
        expect(figs.filter(f => f.count > 0).map(f => f.label.L_Id).sort()).toEqual([...counts.keys()].sort())
        for (const f of figs) expect(f.count, `${f.label.L_Id}, frame ${r}, floor ${floor}`).toBe(counts.get(f.label.L_Id) ?? 0)
        for (const tag of data.tags) expect(atRound(tag.cumulative, r)).toBe(totalFromBoxes.get(tag.label.L_Id) ?? 0)
      }
      const figures = tagFigures([data], "frames", 0, null)
      expect(figures.map(f => f.label.L_Id).sort()).toEqual(curated.map(l => l.L_Id).sort())
      for (const f of figures) expect(f.count).toBe(totalFromBoxes.get(f.label.L_Id) ?? 0)
      expect(chartRanks(data.tags, 50).map(r => r.tag.label.L_Id).sort()).toEqual([...totalFromBoxes.keys()].sort())
      expect(categoryFigures([data]).reduce((n, c) => n + c.total, 0)).toBe([...totalFromBoxes.values()].reduce((a, b) => a + b, 0))
      if (floor === DEFAULTS["bbox.minConf"]) {
        expect(totalFromBoxes.size).toBe(19)
        expect([...totalFromBoxes.values()].reduce((a, b) => a + b, 0)).toBe(726)
      }
    }
  })
})

// @vitest-environment node
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { CONTENT_DIR, ROOT } from "./paths"

type Box = { x: number; y: number; w: number; h: number }
type Event = { S_Label: string; S_At: string; S_Box: Box; S_Conf?: number; S_Src: string; S_From?: string; S_FromConf?: number }
type Labelled = { statLabels: { L_Id: string }[]; stats: Event[] }
type Row = { A_Box: string; A_A: string; A_B: string; A_Verdict: "accept" | "reject" | "uncertain" | "relabel" | "merge"; A_To?: string; A_Pair?: string; A_Why?: string }

const VIEW = path.join(CONTENT_DIR, "hk.nano-banana-pro")
const FILES = {
  rubric: path.join(ROOT, "analysis/ground/rubric.json"),
  proposedStats: path.join(VIEW, "proposals/stats.json"),
  proposedTags: path.join(VIEW, "proposals/tags.json"),
}
const json = <T,>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T
const sha256 = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex")

// analysis/ground/review.py: run.py proposes, two passes judge every box by eye, and only what the review keeps
// reaches the site. These hold the committed files to that, whatever the verdicts were.
describe("the reviewed boxes", () => {
  const proposed = { stats: json<Labelled>(FILES.proposedStats), tags: json<Labelled & Record<string, unknown>>(FILES.proposedTags) }
  const site = { stats: json<Labelled>(path.join(VIEW, "stats.json")), tags: json<Record<string, unknown>>(path.join(VIEW, "tags.json")) }
  const review = json<{ review: Record<string, string | number>; boxes: Row[] }>(path.join(VIEW, "review.json"))
  const rows = review.boxes

  // review.py's order: Leo's labels in stats.json's order, then the tags by id, each in frame order.
  const order = [...proposed.stats.statLabels.map((l) => l.L_Id), ...[...new Set(proposed.tags.stats.map((e) => e.S_Label))].sort()]
  const rank = new Map(order.map((id, i) => [id, i]))
  const events = [...proposed.stats.stats, ...proposed.tags.stats].toSorted(
    (a, b) => rank.get(a.S_Label)! - rank.get(b.S_Label)! || (a.S_At < b.S_At ? -1 : a.S_At > b.S_At ? 1 : 0),
  )

  it("judged the committed proposals under the committed rubric", () => {
    expect(review.review.W_Rubric).toBe(sha256(FILES.rubric))
    expect(review.review.W_Stats).toBe(sha256(FILES.proposedStats))
    expect(review.review.W_Tags).toBe(sha256(FILES.proposedTags))
  })

  it("judged every proposal once, and sends only accepted boxes and relabels to the site", () => {
    expect(rows).toHaveLength(events.length)
    rows.forEach((r, i) => expect(r.A_Box.startsWith(`${events[i]!.S_At}/${events[i]!.S_Label}/`), r.A_Box).toBe(true))
    const verdict = new Map(events.map((e, i) => [e, rows[i]!]))
    const relabelled = (e: Event, r: Row): Event => ({
      S_Label: r.A_To!,
      S_At: e.S_At,
      S_Box: e.S_Box,
      S_Src: "review",
      S_From: e.S_Label,
      S_FromConf: e.S_Conf,
    })
    const boxes: Event[] = []
    const tagBoxes: Event[] = []
    for (const [source, keep] of [
      [proposed.stats.stats, boxes],
      [proposed.tags.stats, tagBoxes],
    ] as const) {
      for (const e of source) {
        const r = verdict.get(e)!
        if (r.A_Verdict === "accept") keep.push(e)
        else if (r.A_Verdict === "relabel") boxes.push(relabelled(e, r))
      }
    }
    const hand = site.stats.stats.filter((e) => e.S_Src === "hand")
    const byRound = (a: Event, b: Event) => Number(a.S_At.slice(1)) - Number(b.S_At.slice(1))
    expect(site.stats.stats).toEqual([...hand, ...boxes.toSorted(byRound)])
    expect(site.tags).toEqual({ ...proposed.tags, stats: tagBoxes })
  })

  it("merges a relabel only into a kept box for its target label on the same frame, with a reason", () => {
    const byId = new Map(rows.map((r) => [r.A_Box, r]))
    for (const r of rows.filter((r) => r.A_Verdict === "merge")) {
      const pair = byId.get(r.A_Pair!)!
      const [at, label] = pair.A_Box.split("/")
      expect(at, r.A_Box).toBe(r.A_Box.split("/")[0])
      if (pair.A_Verdict === "accept") expect(label, r.A_Box).toBe(r.A_To)
      else expect([pair.A_Verdict, pair.A_To], r.A_Box).toEqual(["relabel", r.A_To])
      expect(r.A_Why, r.A_Box).toBeTruthy()
    }
  })

  it("gives a reason wherever the two passes disagreed", () => {
    for (const r of rows.filter((r) => r.A_A !== r.A_B)) expect(r.A_Why, r.A_Box).toBeTruthy()
  })
})

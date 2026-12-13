import { formatAnchor } from "../../src/model/anchor.ts"
import type { ContentView } from "../../src/model/schema"
import { round } from "../../src/model/types"
import { analysisGray, ssim, stillRgb, type Gray } from "./image"
import type { ClipsRecord } from "./manifest"
import { clipEnds } from "./verify"

// One row per frame: how closely the clip arriving at it ends on the still, the still matches the start of
// the clip leaving it, and the one clip's end matches the next one's start. 1 is identical.
export type SeamRow = { at: string; endVsStill?: number; stillVsNext?: number; endVsNext?: number }

type Options = { view: ContentView; record: ClipsRecord; mediaDir: string; stills: string[] }

export async function measureSeams(opts: Options): Promise<SeamRow[]> {
  const { view, record, mediaDir } = opts
  const byFrom = new Map(record.clips.map((c) => [c.T_From, c]))
  const ends = new Map(await Promise.all(record.clips.map(async (c) => [c.T_From, await clipEnds(mediaDir, c, "fwd")] as const)))
  const rows: SeamRow[] = []
  for (let r = 1; r <= view.V_Rounds; r++) {
    const row: SeamRow = { at: formatAnchor({ round: round(r), pos: 0 }) }
    const arriving = byFrom.get(r - 1)
    const leaving = byFrom.get(r)
    const clip = arriving ?? leaving
    if (clip) {
      const { C_W: w, C_H: h } = clip
      const gray = (rgb: Uint8Array): Gray => analysisGray(rgb, w, h)
      const still = gray(await stillRgb(opts.stills[r - 1]!, w, h))
      const end = arriving && gray(ends.get(r - 1)!.last)
      const next = leaving && gray(ends.get(r)!.first)
      if (end) row.endVsStill = ssim(end, still)
      if (next) row.stillVsNext = ssim(still, next)
      if (end && next) row.endVsNext = ssim(end, next)
    }
    rows.push(row)
  }
  return rows
}

export function seamsCsv(rows: SeamRow[]): string {
  const cell = (n?: number) => (n === undefined ? "" : n.toFixed(4))
  return ["at,end_vs_still,still_vs_next,end_vs_next", ...rows.map((r) => [r.at, cell(r.endVsStill), cell(r.stillVsNext), cell(r.endVsNext)].join(","))].join("\n") + "\n"
}

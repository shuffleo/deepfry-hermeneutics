import { describe, expect, it } from "vitest"
import lockJson from "../../analysis/ground/models.lock.json"
import tagsJson from "../../content/hk.nano-banana-pro/tags.json"
import { fixtureRun } from "./fixtures"
import { lockedRun, pinOf, runCredit, tagsAt } from "./tags"
import { round, type FrameTags } from "./types"

describe("pinOf", () => {
  it("reads a repo, its 40-character revision and the weights file", () => {
    expect(pinOf("IDEA-Research/grounding-dino-base@12bdfa3120f3e7ec7b434d90674b3396eccf88eb:model.safetensors")).toEqual({
      repo: "IDEA-Research/grounding-dino-base",
      revision: "12bdfa3120f3e7ec7b434d90674b3396eccf88eb",
      file: "model.safetensors",
    })
    expect(pinOf("google-bert/bert-base-uncased@86b5e0934494bd15c9632b12f734a8a67f723594")).not.toHaveProperty("file")
  })

  it("refuses a branch, a short hash or no revision", () => {
    expect(pinOf("IDEA-Research/grounding-dino-base@main")).toBeNull()
    expect(pinOf("IDEA-Research/grounding-dino-base@12bdfa3")).toBeNull()
    expect(pinOf("IDEA-Research/grounding-dino-base")).toBeNull()
  })
})

describe("lockedRun", () => {
  it("writes the pins the committed run carries from analysis/ground/models.lock.json", () => {
    const { D_Tagger, D_TagCode, D_TagTok, D_Detector } = tagsJson.run
    expect(lockedRun(lockJson)).toEqual({ D_Tagger, D_TagCode, D_TagTok, D_Detector })
  })
})

describe("runCredit", () => {
  it("names both models with their revisions shortened to 7 characters", () => {
    expect(runCredit(fixtureRun)).toBe("Tags by RAM++ 84d4aee, boxes by Grounding DINO base 12bdfa3")
  })
})

describe("tagsAt", () => {
  const frameTags: FrameTags[] = [
    { E_At: { round: round(1), pos: 0 }, E_Hash: "a", E_Tags: [{ id: "tag:sign", score: 0.7 }, { id: "tag:city", score: 0.99 }, { id: "tag:neon", score: 0.8 }] },
    { E_At: { round: round(2), pos: 0 }, E_Hash: "b", E_Tags: [] },
  ]

  it("gives the frame's tags, highest score first", () => {
    expect(tagsAt(frameTags, round(1)).map((t) => t.id)).toEqual(["tag:city", "tag:neon", "tag:sign"])
    expect(frameTags[0]!.E_Tags[0]!.id, "the stored order stays").toBe("tag:sign")
  })

  it("gives none on an untagged or missing frame", () => {
    expect(tagsAt(frameTags, round(2))).toEqual([])
    expect(tagsAt(frameTags, round(3))).toEqual([])
  })
})

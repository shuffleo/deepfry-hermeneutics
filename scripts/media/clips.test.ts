// @vitest-environment node
import { mkdtemp, rename } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { readFrameCode } from "../../src/model/framecode"
import type { ContentView } from "../../src/model/schema"
import { ms } from "../../src/model/types"
import { encodeClips } from "./encode"
import { readFrames } from "./ffmpeg"
import { fixtureStills } from "./fixtures.test-helper"
import type { ClipsRecord } from "./manifest"
import { measureSeams } from "./seams"
import { makeSyntheticClip } from "./synthetic"
import { verifyClips } from "./verify"

// ffmpeg and sharp share the machine with every other test file.
vi.setConfig({ testTimeout: 60_000 })

// Three 112 × 150 stills and two 500 ms clips at 24 fps: the real pipeline at a size that runs in seconds.
const W = 112
const H = 150
const view = {
  V_Key: "fixture.synthetic",
  V_Place: "fixture",
  V_Model: "synthetic",
  V_Label: "Fixture",
  V_Mode: "video",
  V_Rounds: 3,
  V_AspectW: 56,
  V_AspectH: 75,
  V_TMs: 500,
} as ContentView

let dir: string
let stills: string[]
let masters: string[]
let good: ClipsRecord
let mediaDir: string

async function encode(name: string, list: string[], opts: Partial<Parameters<typeof encodeClips>[0]> = {}) {
  return encodeClips({
    view,
    masters: list,
    mediaDir: path.join(dir, name),
    prefix: "fixture.synthetic/clips",
    gop: 12,
    reverse: false,
    layout: "clips",
    cacheDir: path.join(dir, "cache"),
    ...opts,
  })
}

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "clips-"))
  stills = await fixtureStills(path.join(dir, "stills"), W, H)
  masters = []
  for (const i of [0, 1]) {
    const out = path.join(dir, "masters", `t0${i + 1}-0${i + 2}.mp4`)
    await makeSyntheticClip({ from: stills[i]!, to: stills[i + 1]!, clip: i + 1, out, size: { w: W, h: H }, fps: 24, ms: 500 })
    masters.push(out)
  }
  mediaDir = path.join(dir, "good")
  good = await encode("good", masters, { reverse: true })
}, 120_000)

const verify = (record: ClipsRecord, v: ContentView = view, media = mediaDir) => verifyClips({ view: v, record, mediaDir: media, stills })

describe("synthetic clips", () => {
  it("stamp the clip and frame number in the bottom rows", async () => {
    const file = path.join(mediaDir, good.clips[1]!.C_Src.fwd!)
    const frames = await readFrames(file, [0, 11])
    expect(readFrameCode(frames.get(0)!, W, H, 3)).toEqual({ clip: 2, frame: 0 })
    expect(readFrameCode(frames.get(11)!, W, H, 3)).toEqual({ clip: 2, frame: 11 })
  })

  it("encode to H.264 with forward and reversed copies named by content hash", () => {
    expect(good.clips).toHaveLength(2)
    expect(good.clips[0]).toMatchObject({ T_From: 1, C_W: W, C_H: H, C_Fps: 24, C_Frames: 12 })
    expect(good.clips[0]!.C_Src.fwd).toMatch(/^fixture\.synthetic\/clips\/01-02\.[0-9a-f]{8}\.mp4$/)
    expect(good.clips[0]!.C_Src.rev).toMatch(/^fixture\.synthetic\/clips\/01-02\.rev\.[0-9a-f]{8}\.mp4$/)
  })
})

describe("verifyClips", () => {
  it("accepts a good set", async () => {
    expect(await verify(good)).toEqual([])
  })

  it("rejects a set with a missing clip", async () => {
    const issues = await verify({ ...good, clips: good.clips.slice(0, 1) })
    expect(issues.join("\n")).toMatch(/1 clip for 2 transitions/)
  })

  it("rejects a clip whose frame count disagrees with T_Ms", async () => {
    const issues = await verify(good, { ...view, V_TMsAt: { R02: ms(1000) } })
    expect(issues.join("\n")).toMatch(/R02.*12 frames.*500 ms.*1000 ms/)
  })

  it("rejects a swapped pair", async () => {
    const swapped = await encode("swapped", [masters[1]!, masters[0]!])
    const issues = await verify(swapped, view, path.join(dir, "swapped"))
    expect(issues.join("\n")).toMatch(/R01→R02 first frame does not match still R01/)
    expect(issues.join("\n")).toMatch(/R02→R03 last frame does not match still R03/)
  })

  it("rejects a clip at a different size", async () => {
    const odd = path.join(dir, "masters", "odd.mp4")
    await makeSyntheticClip({ from: stills[1]!, to: stills[2]!, clip: 2, out: odd, size: { w: 120, h: 160 }, fps: 24, ms: 500 })
    const mixed = await encode("mixed", [masters[0]!, odd])
    const issues = await verify(mixed, view, path.join(dir, "mixed"))
    expect(issues.join("\n")).toMatch(/R02→R03 is 120 × 160, not the first clip's 112 × 150/)
  })

  it("accepts the same clips stitched into one file", async () => {
    const stitched = await encode("stitched", masters, { layout: "stitched", reverse: true })
    expect(stitched.clips[1]!.C_Src.fwd).toMatch(/^fixture\.synthetic\/clips\/stitched\.[0-9a-f]{8}\.mp4#t=0\.5,1$/)
    expect(await verify(stitched, view, path.join(dir, "stitched"))).toEqual([])
  })

  it("reads a renamed file as missing", async () => {
    const moved = await encode("moved", masters)
    const file = path.join(dir, "moved", moved.clips[0]!.C_Src.fwd!)
    await rename(file, `${file}.gone`)
    expect((await verify(moved, view, path.join(dir, "moved"))).join("\n")).toMatch(/R01→R02: .*01-02\.[0-9a-f]{8}\.mp4 is missing/)
  })
})

describe("measureSeams", () => {
  it("scores synthetic clips 1.0 at every boundary, because they start and end on the stills", async () => {
    const rows = await measureSeams({ view, record: good, mediaDir, stills })
    expect(rows.map((r) => r.at)).toEqual(["R01", "R02", "R03"])
    const scores = rows.flatMap((r) => [r.endVsStill, r.stillVsNext, r.endVsNext]).filter((s) => s !== undefined)
    expect(scores).toHaveLength(5)
    for (const s of scores) expect(s).toBeGreaterThanOrEqual(0.99)
  })

  it("scores a clip that ends on the wrong still lower", async () => {
    const swapped = await encode("seams-swapped", [masters[1]!, masters[0]!])
    const rows = await measureSeams({ view, record: swapped, mediaDir: path.join(dir, "seams-swapped"), stills })
    expect(rows[1]!.endVsStill!).toBeLessThan(0.9)
  })
})

// @vitest-environment node
import { mkdtemp, readdir } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import sharp from "sharp"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { deriveFrame, type DerivedFrame } from "./derive"
import { fixtureJpeg } from "./fixtures.test-helper"
import { verifyStills } from "./verify"

// ffmpeg and sharp share the machine with every other test file.
vi.setConfig({ testTimeout: 60_000 })

const view = { V_AspectW: 56, V_AspectH: 75 }
let dir: string
let small: DerivedFrame
let large: DerivedFrame

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "derive-"))
  const a = await fixtureJpeg(path.join(dir, "01.jpeg"), 896, 1200)
  const b = await fixtureJpeg(path.join(dir, "02.jpeg"), 1792, 2400)
  const out = path.join(dir, "media")
  const opts = { view, mediaDir: out, prefix: "fixture.view/frames", cacheDir: path.join(dir, "cache") }
  small = await deriveFrame({ ...opts, master: a, round: 1 })
  large = await deriveFrame({ ...opts, master: b, round: 2 })
}, 120_000)

async function meta(frame: DerivedFrame, tier: keyof DerivedFrame["F_Src"]) {
  return sharp(path.join(dir, "media", frame.F_Src[tier])).metadata()
}

describe("deriveFrame", () => {
  it("builds 1008 × 1350 mid and 1344 × 1800 full from both native sizes", async () => {
    for (const f of [small, large]) {
      expect(await meta(f, "thumb")).toMatchObject({ format: "webp", width: 168, height: 225 })
      expect(await meta(f, "mid")).toMatchObject({ format: "webp", width: 1008, height: 1350 })
      expect(await meta(f, "full")).toMatchObject({ format: "webp", width: 1344, height: 1800 })
    }
  })

  it("keeps the zoom tier at each native size and records it", async () => {
    expect(await meta(small, "zoom")).toMatchObject({ width: 896, height: 1200 })
    expect(await meta(large, "zoom")).toMatchObject({ width: 1792, height: 2400 })
    expect([small.F_NatW, small.F_NatH, large.F_NatW, large.F_NatH]).toEqual([896, 1200, 1792, 2400])
  })

  it("strips every metadata block the masters carry", async () => {
    for (const f of [small, large]) {
      for (const tier of ["thumb", "mid", "full", "zoom"] as const) {
        const m = await meta(f, tier)
        expect(m.exif, `${tier} exif`).toBeUndefined()
        expect(m.icc, `${tier} icc`).toBeUndefined()
        expect(m.xmp, `${tier} xmp`).toBeUndefined()
      }
    }
  })

  it("names each file by round, tier and an 8-character content hash", async () => {
    expect(small.F_Src.full).toMatch(/^fixture\.view\/frames\/01\.full\.[0-9a-f]{8}\.webp$/)
    expect(large.F_Src.zoom).toMatch(/^fixture\.view\/frames\/02\.zoom\.[0-9a-f]{8}\.webp$/)
    expect(small.F_Hash).toMatch(/^[0-9a-f]{64}$/)
    expect(await readdir(path.join(dir, "media", "fixture.view", "frames"))).toHaveLength(8)
  })

  it("passes verifyStills at the exact sizes, and fails it over budget or off the native size", async () => {
    const opts = { view, mediaDir: path.join(dir, "media"), masters: [path.join(dir, "01.jpeg"), path.join(dir, "02.jpeg")] }
    const ok = await verifyStills({ ...opts, frames: [small, large] })
    expect(ok.issues).toEqual([])
    expect(ok.bytes.full).toBeGreaterThan(0)
    expect(ok.maxZoom).toBeGreaterThan(0)

    const over = await verifyStills({ ...opts, frames: [small, large], budgets: { thumb: 1.5, mid: 28, full: 0.0001, zoomFrame: 3 } })
    expect(over.issues.join("\n")).toMatch(/full totals .* MB, above 0\.0001 MB/)

    const off = await verifyStills({ ...opts, frames: [small, { ...large, F_NatW: 1790 }] })
    expect(off.issues.join("\n")).toMatch(/R02: F_NatW × F_NatH 1790 × 2400 is not the master's 1792 × 2400/)

    const swapped = await verifyStills({ ...opts, frames: [small, { ...large, F_Src: { ...large.F_Src, mid: small.F_Src.thumb } }] })
    expect(swapped.issues.join("\n")).toMatch(/R02 mid: 168 × 225, expected 1008 × 1350/)
  })

  it("gives the same files when run again from its cache", async () => {
    const again = await deriveFrame({
      view,
      master: path.join(dir, "02.jpeg"),
      round: 2,
      mediaDir: path.join(dir, "media"),
      prefix: "fixture.view/frames",
      cacheDir: path.join(dir, "cache"),
    })
    expect(again).toEqual(large)
  })
})

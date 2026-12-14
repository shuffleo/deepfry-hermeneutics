import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { hkManifest } from "@/model/fixtures"
import { startOf, buildTimeline } from "@/model/timeline"
import { ms, round } from "@/model/types"
import { decodePoster, posterOf } from "./poster"

describe("the stage's poster", () => {
  it("is the thumb of the round the player starts on", () => {
    const tl = buildTimeline(hkManifest.view.V_Rounds, 1000)
    expect(posterOf(hkManifest, tl, ms(0))).toBe(`/media/${hkManifest.frames[0]!.F_Src.thumb}`)
    expect(posterOf(hkManifest, tl, ms(startOf(tl, round(7)) + 10))).toBe(`/media/${hkManifest.frames[6]!.F_Src.thumb}`)
  })
})

describe("decoding the poster", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const image = (decode: () => Promise<void>) => {
    const img = { src: "", decode }
    return { img, make: () => img }
  }
  const settled = (p: Promise<void>) => {
    let done = false
    void p.then(() => (done = true))
    return () => done
  }

  it("resolves once the picture has decoded, after loading it from its address", async () => {
    let finish!: () => void
    const { img, make } = image(() => new Promise((resolve) => (finish = resolve)))
    const done = settled(decodePoster("/media/a.webp", 1000, make))
    await vi.advanceTimersByTimeAsync(10)
    expect(img.src).toBe("/media/a.webp")
    expect(done()).toBe(false)
    finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(done()).toBe(true)
  })

  it("stops waiting after the wait, so a slow picture does not hold the editor back", async () => {
    const done = settled(decodePoster("/media/a.webp", 1000, image(() => new Promise(() => {})).make))
    await vi.advanceTimersByTimeAsync(999)
    expect(done()).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(done()).toBe(true)
  })

  it("resolves when the picture fails to decode, or the browser cannot decode ahead", async () => {
    const failed = settled(decodePoster("/media/a.webp", 1000, image(() => Promise.reject(new Error("EncodingError"))).make))
    const unsupported = settled(decodePoster("/media/a.webp", 1000, () => ({ src: "" }) as HTMLImageElement))
    await vi.advanceTimersByTimeAsync(0)
    expect(failed()).toBe(true)
    expect(unsupported()).toBe(true)
  })
})

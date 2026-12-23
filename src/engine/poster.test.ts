import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { hkManifest } from "@/model/fixtures"
import { startOf, buildTimeline } from "@/model/timeline"
import { ms, round } from "@/model/types"
import { decodePoster, decodeSwitchPoster, posterOf } from "./poster"

describe("the stage's poster", () => {
  it("is the stage still of the round the player starts on", () => {
    const tl = buildTimeline(hkManifest.view.V_Rounds, 1000)
    expect(posterOf(hkManifest, tl, ms(0))).toBe(`/media/${hkManifest.frames[0]!.F_Src.mid}`)
    expect(posterOf(hkManifest, tl, ms(startOf(tl, round(7)) + 10))).toBe(`/media/${hkManifest.frames[6]!.F_Src.mid}`)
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


describe("switching source posters", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it("waits for actual decoding, not the intro's shorter timeout", async () => {
    let finish!: () => void
    let ready = false
    const img = { src: "", decode: () => new Promise<void>((resolve) => { finish = resolve }) }
    const p = decodeSwitchPoster("/media/new.webp", () => img).then(() => { ready = true })
    await vi.advanceTimersByTimeAsync(2500)
    expect(ready).toBe(false)
    expect(img.src).toBe("/media/new.webp")
    finish()
    await p
    expect(ready).toBe(true)
  })

  it("rejects failed and timed-out images so the old source can stay visible", async () => {
    await expect(decodeSwitchPoster("/bad.webp", () => ({ src: "", decode: async () => { throw new Error("decode") } }))).rejects.toThrow("decode")
    const p = decodeSwitchPoster("/slow.webp", () => ({ src: "", decode: () => new Promise<void>(() => {}) }), 1000)
    const fails = expect(p).rejects.toThrow("timed out")
    await vi.advanceTimersByTimeAsync(1000)
    await fails
  })
})

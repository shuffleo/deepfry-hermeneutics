import { describe, expect, it } from "vitest"
import { hkManifest } from "@/model/fixtures"
import { round, type Round } from "@/model/types"
import type { Bitmap } from "./media"
import { createZoomTier, needsZoom } from "./zoomTier"

const NATIVE = [1792, 2400] as const

function setup(keep: number, { hold = false } = {}) {
  const fetched: string[] = []
  const closed: string[] = []
  const signals: AbortSignal[] = []
  const pending: (() => void)[] = []
  let changes = 0
  const fetch = (url: string, signal: AbortSignal) =>
    new Promise<Blob>((resolve) => {
      signals.push(signal)
      const go = () => {
        fetched.push(url)
        resolve(new Blob([url]))
      }
      if (hold) pending.push(go)
      else go()
    })
  const decode = async (blob: Blob): Promise<Bitmap> => {
    const url = await blob.text()
    return { width: NATIVE[0], height: NATIVE[1], close: () => closed.push(url) }
  }
  const tier = createZoomTier({ manifest: hkManifest, keep, fetch, decode, onChange: () => changes++ })
  return { tier, fetched, closed, signals, pending, changes: () => changes }
}

const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r))
}
const zoomUrl = (r: Round) => `/media/${hkManifest.frames[r - 1]!.F_Src.zoom}`

describe("needsZoom (MD8)", () => {
  it("asks for the zoom tier once the magnified view needs more pixels across than the stage tier holds", () => {
    expect(needsZoom({ backingWidth: 448, zoom: 2.5, stageWidth: 1008, nativeWidth: 1792 })).toBe(true)
    expect(needsZoom({ backingWidth: 448, zoom: 2, stageWidth: 1008, nativeWidth: 1792 })).toBe(false)
    expect(needsZoom({ backingWidth: 600, zoom: 2.5, stageWidth: 1344, nativeWidth: 1792 })).toBe(true)
  })

  it("never asks when the native frame is no wider than the stage tier", () => {
    expect(needsZoom({ backingWidth: 448, zoom: 8, stageWidth: 1008, nativeWidth: 896 })).toBe(false)
  })
})

describe("the zoom tier", () => {
  it("fetches and decodes a frame's zoom tier once, then hands it out", async () => {
    const { tier, fetched, changes } = setup(2)
    expect(tier.picture(round(20))).toBeNull()
    tier.want(round(20))
    tier.want(round(20))
    await settle()
    expect(fetched).toEqual([zoomUrl(round(20))])
    expect(tier.picture(round(20))).toMatchObject({ width: NATIVE[0], height: NATIVE[1] })
    expect(changes()).toBe(1)
    expect(tier.decodedBytes()).toBe(NATIVE[0] * NATIVE[1] * 4)
  })

  it("keeps two frames decoded on desktops, closing the least recently wanted", async () => {
    const { tier, closed } = setup(2)
    for (const r of [13, 14, 13, 15]) {
      tier.want(round(r))
      await settle()
    }
    expect(closed).toEqual([zoomUrl(round(14))])
    expect(tier.picture(round(13))).not.toBeNull()
    expect(tier.picture(round(14))).toBeNull()
    expect(tier.picture(round(15))).not.toBeNull()
    expect(tier.decodedBytes()).toBe(2 * NATIVE[0] * NATIVE[1] * 4)
  })

  it("keeps one on phones and tablets", async () => {
    const { tier, closed } = setup(1)
    tier.want(round(13))
    await settle()
    tier.want(round(14))
    await settle()
    expect(closed).toEqual([zoomUrl(round(13))])
    expect(tier.picture(round(14))).not.toBeNull()
  })

  it("closes a frame that arrives after it stopped being wanted", async () => {
    const { tier, closed, pending } = setup(1, { hold: true })
    tier.want(round(13))
    tier.want(round(14))
    for (const go of pending.splice(0)) go()
    await settle()
    expect(closed).toEqual([zoomUrl(round(13))])
    expect(tier.picture(round(13))).toBeNull()
    expect(tier.picture(round(14))).not.toBeNull()
  })

  it("aborts what is in flight and closes what it holds when disposed", async () => {
    const { tier, closed, signals } = setup(2, { hold: true })
    tier.want(round(13))
    tier.dispose()
    expect(signals.every((s) => s.aborted)).toBe(true)

    const held = setup(2)
    held.tier.want(round(20))
    await settle()
    held.tier.dispose()
    expect(held.closed).toEqual([zoomUrl(round(20))])
    expect(held.tier.decodedBytes()).toBe(0)
    expect(closed).toEqual([])
  })
})

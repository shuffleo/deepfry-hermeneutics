import { describe, expect, it, vi } from "vitest"
import { hkManifest } from "@/model/fixtures"
import { round } from "@/model/types"
import { createMediaStore, type Bitmap } from "./media"

// Tier widths from the media pipeline, at the HK frame's 56:75.
const SIZE = { thumb: [168, 225], mid: [1008, 1350] } as const

function setup(manifest = hkManifest, { hold = new Set<string>() } = {}) {
  const fetched: string[] = []
  const closed: string[] = []
  const pending = new Map<string, () => void>()
  const fetch = (url: string) =>
    new Promise<Blob>((resolve) => {
      const go = () => {
        fetched.push(url)
        resolve(new Blob([url]))
      }
      if (hold.has(url)) pending.set(url, go)
      else go()
    })
  const decode = async (blob: Blob): Promise<Bitmap> => {
    const url = await blob.text()
    const [width, height] = url.includes("/thumb/") ? SIZE.thumb : SIZE.mid
    return { width, height, close: () => closed.push(url) }
  }
  const onChange = vi.fn()
  const store = createMediaStore({ manifest, tier: "mid", fetch, decode, concurrency: 4, onChange })
  return { store, fetched, closed, pending, onChange }
}

const settle = async () => {
  for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r))
}

const thumbBytes = 50 * SIZE.thumb[0] * SIZE.thumb[1] * 4
const midBytes = SIZE.mid[0] * SIZE.mid[1] * 4

describe("the media store", () => {
  it("decodes every thumb and only the stage stills inside the decode window, and counts their bytes", async () => {
    const { store } = setup()
    store.setWindow([round(1), round(2)])
    store.start()
    await settle()
    expect(store.decodedBytes()).toBe(thumbBytes + 2 * midBytes)
  })

  it("closes stills that leave the window and keeps the thumbs", async () => {
    const { store, closed } = setup()
    store.setWindow([round(1), round(2)])
    store.start()
    await settle()
    store.setWindow([round(2), round(3)])
    await settle()
    expect(closed).toEqual([`/media/${hkManifest.frames[0]!.F_Src.mid}`])
    expect(store.decodedBytes()).toBe(thumbBytes + 2 * midBytes)
  })

  it("shows the thumb until the stage still decodes, and says when a sharper picture arrives", async () => {
    const midOf3 = `/media/${hkManifest.frames[2]!.F_Src.mid}`
    const { store, pending, onChange } = setup(hkManifest, { hold: new Set([midOf3]) })
    store.setWindow([round(3)])
    store.start()
    await settle()
    expect(store.still(round(3))?.tier).toBe("thumb")

    onChange.mockClear()
    pending.get(midOf3)!()
    await settle()
    expect(store.still(round(3))?.tier).toBe("stage")
    expect(onChange).toHaveBeenCalled()
  })

  it("keeps handing out a frame's thumb after its stage still decodes, for a scrub too fast for stills", async () => {
    const { store } = setup()
    store.setWindow([round(3)])
    store.start()
    await settle()
    expect(store.still(round(3))?.tier).toBe("stage")
    expect(store.thumb(round(3))).toMatchObject({ tier: "thumb", bitmap: { width: SIZE.thumb[0] } })
  })

  it("fetches a tapped frame's thumb and still first", async () => {
    const { store, fetched } = setup()
    store.jump(round(38))
    store.start()
    await settle()
    const f38 = hkManifest.frames[37]!.F_Src
    expect(fetched.slice(0, 2)).toEqual([`/media/${f38.thumb}`, `/media/${f38.mid}`])
  })

  it("fetches each frame's thumb and stage still once, and nothing else", async () => {
    const { store, fetched } = setup()
    store.start()
    await settle()
    expect([...fetched].sort()).toEqual(hkManifest.frames.flatMap((f) => [`/media/${f.F_Src.thumb}`, `/media/${f.F_Src.mid}`]).sort())
  })

  it("closes everything on dispose", async () => {
    const { store, closed } = setup()
    store.setWindow([round(1)])
    store.start()
    await settle()
    store.dispose()
    expect(closed.length).toBe(51)
    expect(store.decodedBytes()).toBe(0)
  })

  // MD5: the zoom tier for the frame on screen goes before the preload of every other frame.
  it("stands aside for the zoom tier: calls off the stills in flight, starts nothing new, then fetches those first", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const started: string[] = []
    const signals = new Map<string, AbortSignal>()
    const finish = new Map<string, () => void>()
    const fetch = (url: string, signal: AbortSignal) =>
      new Promise<Blob>((resolve, reject) => {
        started.push(url)
        signals.set(url, signal)
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))
        finish.set(url, () => resolve(new Blob([url])))
      })
    const decode = async (): Promise<Bitmap> => ({ width: 1, height: 1, close() {} })
    const store = createMediaStore({ manifest: hkManifest, tier: "mid", fetch, decode, concurrency: 2 })
    const mid = (r: number) => `/media/${hkManifest.frames[r - 1]!.F_Src.mid}`
    const thumb = (r: number) => `/media/${hkManifest.frames[r - 1]!.F_Src.thumb}`
    store.start()
    // Interleaved prefetch: finish the first two thumbs, leaving their stills in flight.
    finish.get(thumb(1))!()
    await settle()
    finish.get(thumb(2))!()
    await settle()
    expect(started).toEqual([thumb(1), mid(1), thumb(2), mid(2)])

    store.standAside(true)
    expect(signals.get(mid(1))!.aborted && signals.get(mid(2))!.aborted).toBe(true)
    await settle()
    expect(started.length, "nothing new while it stands aside").toBe(4)

    store.standAside(false)
    await settle()
    expect(started.slice(4)).toEqual([mid(1), mid(2)])
    expect(error, "a still called off is not a failure").not.toHaveBeenCalled()
    store.dispose()
    vi.restoreAllMocks()
  })

  describe("a fetch that fails", () => {
    const failing = () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {})
      const fetch = (url: string) => (url.includes("/thumb/") ? Promise.reject(new TypeError("NetworkError")) : new Promise<Blob>(() => {}))
      const decode = async (): Promise<Bitmap> => ({ width: 1, height: 1, close() {} })
      const store = createMediaStore({ manifest: hkManifest, tier: "mid", fetch, decode, concurrency: 1 })
      return { store, error }
    }

    it("is reported a second later, since Firefox fails every running fetch as a reload begins and the page then goes", async () => {
      vi.useFakeTimers()
      try {
        const { store, error } = failing()
        store.start()
        await vi.advanceTimersByTimeAsync(999)
        expect(error).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(1)
        expect(error).toHaveBeenCalledWith(expect.stringContaining("did not load"), expect.any(TypeError))
      } finally {
        vi.useRealTimers()
        vi.restoreAllMocks()
      }
    })

    it("is not reported once the store is disposed", async () => {
      vi.useFakeTimers()
      try {
        const { store, error } = failing()
        store.start()
        await vi.advanceTimersByTimeAsync(500)
        store.dispose()
        await vi.advanceTimersByTimeAsync(1000)
        expect(error).not.toHaveBeenCalled()
      } finally {
        vi.useRealTimers()
        vi.restoreAllMocks()
      }
    })
  })

  it("reports a thumb that fails to decode a second later, since WebKit fails a pending blob read as a reload begins", async () => {
    vi.useFakeTimers()
    try {
      const error = vi.spyOn(console, "error").mockImplementation(() => {})
      const fetch = async () => new Blob()
      const decode = (): Promise<Bitmap> => Promise.reject(new DOMException("An error occured reading the Blob argument", "InvalidStateError"))
      const store = createMediaStore({ manifest: hkManifest, tier: "mid", fetch, decode, concurrency: 1 })
      store.start()
      await vi.advanceTimersByTimeAsync(999)
      expect(error).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1)
      expect(error).toHaveBeenCalledWith(expect.stringContaining("thumb 1 did not decode"), expect.any(DOMException))
    } finally {
      vi.useRealTimers()
      vi.restoreAllMocks()
    }
  })
})

import { describe, expect, it, vi } from "vitest"
import { hkManifest } from "@/model/fixtures"
import { round, type Clip, type ViewManifest } from "@/model/types"
import { createMediaStore, type Bitmap } from "./media"

// Tier widths from the media pipeline, at the HK frame's 56:75.
const SIZE = { thumb: [168, 225], mid: [1008, 1350] } as const

const clip: Clip = { C_W: 1080, C_H: 1446, C_Fps: 24, C_Frames: 72, C_Src: { fwd: "c.mp4" }, C_Hash: "c" }
const videoManifest: ViewManifest = {
  ...hkManifest,
  view: { ...hkManifest.view, V_Mode: "video" },
  transitions: hkManifest.transitions.map((t) => ({ ...t, T_Clip: { ...clip, C_Src: { fwd: `clips/${t.T_From}.mp4` } } })),
}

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

  it("hands over a clip's bytes once fetched, moving a clip asked for early ahead of all but the thumbs", async () => {
    const { store, fetched } = setup(videoManifest)
    const blob = store.clip(37)
    store.start()
    expect(await (await blob)!.text()).toBe("/media/clips/38.mp4")
    const f38 = hkManifest.frames[37]!.F_Src
    expect(fetched.slice(0, 2)).toEqual([`/media/${f38.thumb}`, `/media/${f38.mid}`])
    expect(fetched.slice(2, 51).every((url) => url.includes("/thumb/"))).toBe(true)
    expect(fetched[51]).toBe("/media/clips/38.mp4")
  })

  it("fetches clips no further than the range ahead of the playhead, and moves on as the playhead does", async () => {
    const { store, fetched } = setup(videoManifest)
    store.setClipRange(round(1), 10)
    store.start()
    await settle()
    const clips = () => fetched.filter((u) => u.includes("/clips/"))
    expect(clips()).toEqual(Array.from({ length: 11 }, (_, i) => `/media/clips/${i + 1}.mp4`))

    store.setClipRange(round(5), 10)
    await settle()
    expect(clips().length).toBe(15)

    // The clip leaving frame 3 is behind the range now, so it was let go and comes back only when asked for.
    expect(await (await store.clip(2))!.text()).toBe("/media/clips/3.mp4")
    expect(clips().filter((u) => u === "/media/clips/3.mp4").length).toBe(2)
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
})

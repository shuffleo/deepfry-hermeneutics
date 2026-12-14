import { describe, expect, it, vi } from "vitest"
import { evenTransitions } from "@/model/fixtures"
import { buildTimeline, VIDEO_FRAME_MS } from "@/model/timeline"
import { ms, type Clip } from "@/model/types"
import { createS1 } from "./s1"
import type { VideoLike } from "./source"

const FPS = 24
const clipOf = (frames: number): Clip => ({ C_W: 1080, C_H: 1446, C_Fps: FPS, C_Frames: frames, C_Src: { fwd: "x.mp4" }, C_Hash: "x" })
const transitions = evenTransitions(6, 3000).map((t) => ({ ...t, T_Clip: clipOf(72) }))
const tl = buildTimeline(transitions)

// A <video> whose loads and seeks land a task later. Like a browser, it reports the time it was asked for, while the
// frame it shows is the one that time falls in.
class FakeVideo extends EventTarget implements VideoLike {
  muted = false
  playsInline = false
  preload = ""
  paused = true
  readyState = 0
  seeking = false
  refuse = false
  refuseBlobs = false
  // Loads a Blob's URL, then fails on it a task later, as a decode error does.
  failBlobsLate = false
  // Stalls on a Blob's URL before any data and never fails, as Playwright's Linux WebKit sometimes does.
  stallBlobs = false
  private time = 0
  private source = ""
  get src() {
    return this.source
  }
  set src(url: string) {
    this.source = url
    this.readyState = 0
    setTimeout(() => {
      if (this.source !== url) return
      if (this.refuseBlobs && url.startsWith("blob:")) return this.dispatchEvent(new Event("error"))
      if (this.stallBlobs && url.startsWith("blob:")) return this.dispatchEvent(new Event("stalled"))
      this.readyState = 2
      this.dispatchEvent(new Event("loadeddata"))
      if (this.failBlobsLate && url.startsWith("blob:"))
        setTimeout(() => {
          if (this.source === url) this.dispatchEvent(new Event("error"))
        })
    })
  }
  get currentTime() {
    return this.time
  }
  set currentTime(t: number) {
    this.seeking = true
    setTimeout(() => {
      this.time = t
      this.seeking = false
      this.dispatchEvent(new Event("seeked"))
    })
  }
  play() {
    if (this.refuse) return Promise.reject(new DOMException("Low Power Mode", "NotAllowedError"))
    this.paused = false
    return Promise.resolve()
  }
  pause() {
    this.paused = true
  }
  removeAttribute(name: string) {
    if (name === "src") this.source = ""
  }
  load() {
    this.readyState = 0
  }
}

function setup(
  fetched = (i: number) => Promise.resolve(new Blob([`clip ${i}`])),
  { refuseBlobs = false, failBlobsLate = false, stallBlobs = false, holdMs = (): number => 0 } = {},
) {
  const videos: FakeVideo[] = []
  const live = new Set<string>()
  let n = 0
  const urls = {
    create: () => {
      const url = `blob:${++n}`
      live.add(url)
      return url
    },
    revoke: (url: string) => live.delete(url),
  }
  const onRefused = vi.fn()
  const onBlobRefused = vi.fn()
  const source = createS1({
    timeline: tl,
    transitions,
    blob: fetched,
    url: (i) => `clips/${i}.mp4`,
    video: () => {
      const v = new FakeVideo()
      v.refuseBlobs = refuseBlobs
      v.failBlobsLate = failBlobsLate
      v.stallBlobs = stallBlobs
      videos.push(v)
      return v
    },
    urls,
    onRefused,
    onBlobRefused,
    holdMs,
  })
  return { source, videos, live, onRefused, onBlobRefused, created: () => n }
}

const settle = async (tasks = 6) => {
  for (let i = 0; i < tasks; i++) await new Promise((r) => setTimeout(r))
}

// Clip time in seconds for timeline time t.
const clipTime = (t: number) => (t - tl.starts[Math.floor(t / 3000)]!) / 1000

describe("S1, the baseline video source", () => {
  it("has no frame until the clip under t loads and seeks, then one within one video frame of t", async () => {
    const { source } = setup()
    expect(source.frameAt(ms(4500))).toBeNull()
    await settle()
    const frame = source.frameAt(ms(4500))
    expect(frame).not.toBeNull()
    expect(Math.abs(frame!.time - clipTime(4500)) * 1000).toBeLessThanOrEqual(VIDEO_FRAME_MS)
  })

  it("seeks again when t moves into the next frame, though the time shown is less than a frame away", async () => {
    const { source } = setup()
    const frame0 = ms(3000 + 0.5 * VIDEO_FRAME_MS)
    const frame1 = ms(3000 + 1.5 * VIDEO_FRAME_MS)
    source.frameAt(frame0)
    await settle()
    expect(source.frameAt(frame0)).not.toBeNull()
    expect(source.frameAt(frame1)).toBeNull()
    await settle()
    expect(Math.floor(source.frameAt(frame1)!.time * FPS)).toBe(1)
  })

  it("follows random seeks with at most two clips loaded, and frees every one on release", async () => {
    const { source, videos, live } = setup()
    let seed = 7
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    for (let i = 0; i < 1000; i++) {
      const t = ms(random() * (tl.total - 1))
      const frame = source.frameAt(t)
      if (frame) expect(Math.abs(frame.time - clipTime(t)) * 1000).toBeLessThanOrEqual(VIDEO_FRAME_MS)
      if (i % 50 === 0) await settle()
      expect(live.size).toBeLessThanOrEqual(2)
    }
    expect(videos.length).toBe(2)

    source.release()
    expect(live.size).toBe(0)
    for (const v of videos) {
      expect(v.src).toBe("")
      expect(v.paused).toBe(true)
    }
  })

  it("calls play() in the same task as the press, so the user's gesture still counts", async () => {
    const { source, videos } = setup()
    source.frameAt(ms(1000))
    await settle()
    source.setPlaying(true, ms(1000))
    expect(videos.some((v) => !v.paused)).toBe(true)
  })

  it("reports a refused play() instead of holding a frozen frame", async () => {
    const { source, videos, onRefused } = setup()
    source.frameAt(ms(1000))
    await settle()
    for (const v of videos) v.refuse = true
    source.setPlaying(true, ms(1000))
    await settle()
    expect(onRefused).toHaveBeenCalledTimes(1)
  })

  it("preloads the next clip while one plays, and crosses into it without loading again", async () => {
    const { source, videos, created } = setup()
    source.frameAt(ms(2000))
    await settle()
    source.setPlaying(true, ms(2000))
    source.frameAt(ms(2900))
    await settle()
    expect(created()).toBe(2)
    const preloaded = videos[1]!.src

    const next = source.frameAt(ms(3010))
    expect(next?.transition).toBe(1)
    expect(next?.el).toBe(videos[1])
    expect(videos[1]!.src).toBe(preloaded)
    expect(videos[1]!.paused).toBe(false)
  })

  it("keeps the outgoing clip for the hold as it stands at the boundary, not as it stood at creation", async () => {
    let hold = 0
    const { source, videos } = setup(undefined, { holdMs: () => hold })
    source.frameAt(ms(2000))
    await settle()
    source.setPlaying(true, ms(2000))
    await settle()
    const outgoing = videos[0]!.src
    hold = 400
    source.frameAt(ms(3300))
    await settle()
    expect(videos[0]!.src).toBe(outgoing)
    source.frameAt(ms(3400))
    await settle()
    expect(videos[0]!.src).not.toBe(outgoing)
  })

  it("loads the clip from its address when the element refuses the Blob's URL, and says so", async () => {
    const { source, videos, live, onBlobRefused } = setup(undefined, { refuseBlobs: true })
    expect(source.frameAt(ms(4500))).toBeNull()
    await settle()
    const frame = source.frameAt(ms(4500))
    expect(frame?.el.src).toBe("clips/1.mp4")
    expect(Math.abs(frame!.time - clipTime(4500)) * 1000).toBeLessThanOrEqual(VIDEO_FRAME_MS)
    expect(live.size).toBe(0)
    expect(onBlobRefused).toHaveBeenCalledWith(1)
    expect(videos.length).toBe(1)
  })

  it("has no frame from an element that fails after loading, until the clip's address loads", async () => {
    const { source, videos } = setup(undefined, { failBlobsLate: true })
    source.frameAt(ms(4500))
    for (let i = 0; i < 12; i++) {
      const frame = source.frameAt(ms(4500))
      if (frame) expect(frame.el.readyState).toBeGreaterThanOrEqual(2)
      await new Promise((r) => setTimeout(r))
    }
    expect(source.frameAt(ms(4500))?.el.src).toBe("clips/1.mp4")
    expect(videos[0]!.readyState).toBe(2)
  })

  it("loads the clip from its address when the element stalls on the Blob's URL before its first frame", async () => {
    const { source, live, onBlobRefused } = setup(undefined, { stallBlobs: true })
    expect(source.frameAt(ms(4500))).toBeNull()
    await settle()
    const frame = source.frameAt(ms(4500))
    expect(frame?.el.src).toBe("clips/1.mp4")
    expect(Math.abs(frame!.time - clipTime(4500)) * 1000).toBeLessThanOrEqual(VIDEO_FRAME_MS)
    expect(live.size).toBe(0)
    expect(onBlobRefused).toHaveBeenCalledWith(1)
  })

  it("keeps a clip that has loaded when its element stalls", async () => {
    const { source, videos, onBlobRefused } = setup()
    source.frameAt(ms(4500))
    await settle()
    const src = source.frameAt(ms(4500))?.el.src
    expect(src).toMatch(/^blob:/)
    videos[0]!.dispatchEvent(new Event("stalled"))
    await settle()
    expect(source.frameAt(ms(4500))?.el.src).toBe(src)
    expect(onBlobRefused).not.toHaveBeenCalled()
  })

  it("loads every later clip from its address once the browser has refused one Blob URL", async () => {
    const { source, videos, created } = setup(undefined, { refuseBlobs: true })
    source.frameAt(ms(1000))
    await settle()
    expect(source.frameAt(ms(1000))?.el.src).toBe("clips/0.mp4")
    source.frameAt(ms(7000))
    await settle()
    expect(source.frameAt(ms(7000))?.el.src).toBe("clips/2.mp4")
    expect(created()).toBe(1)
    expect(videos.length).toBe(2)
  })

  it("has no frame for a transition whose clip has not arrived", async () => {
    const { source } = setup(() => new Promise(() => {}))
    source.frameAt(ms(1000))
    await settle()
    expect(source.frameAt(ms(1000))).toBeNull()
  })
})

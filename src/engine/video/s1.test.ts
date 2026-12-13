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

// A <video> whose loads and seeks land a task later, and which only ever shows whole frames.
class FakeVideo extends EventTarget implements VideoLike {
  muted = false
  playsInline = false
  preload = ""
  paused = true
  readyState = 0
  seeking = false
  refuse = false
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
      this.readyState = 2
      this.dispatchEvent(new Event("loadeddata"))
    })
  }
  get currentTime() {
    return this.time
  }
  set currentTime(t: number) {
    this.seeking = true
    setTimeout(() => {
      this.time = Math.floor(t * FPS + 1e-6) / FPS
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

function setup(fetched = (i: number) => Promise.resolve(new Blob([`clip ${i}`]))) {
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
  const source = createS1({
    timeline: tl,
    transitions,
    blob: fetched,
    video: () => {
      const v = new FakeVideo()
      videos.push(v)
      return v
    },
    urls,
    onRefused,
  })
  return { source, videos, live, onRefused, created: () => n }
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

  it("has no frame for a transition whose clip has not arrived", async () => {
    const { source } = setup(() => new Promise(() => {}))
    source.frameAt(ms(1000))
    await settle()
    expect(source.frameAt(ms(1000))).toBeNull()
  })
})

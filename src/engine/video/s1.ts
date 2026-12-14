import type { Timeline } from "@/model/timeline"
import type { Transition } from "@/model/types"
import type { VideoFrameRef, VideoLike, VideoSource } from "./source"

type Urls = { create(blob: Blob): string; revoke(url: string): void }

export type S1Options<V extends VideoLike> = {
  timeline: Timeline
  transitions: readonly Transition[]
  // The clip's bytes once the prefetch queue has them; asking moves the clip to the front of the queue.
  blob(transition: number): Promise<Blob | undefined>
  // The clip's address, loaded instead when an element refuses the Blob's URL.
  url(transition: number): string
  video: () => V
  urls?: Urls
  // play() was refused, as Low Power Mode can do; the player returns to paused.
  onRefused(): void
  onBlobRefused?(transition: number): void
  // A new frame went to the compositor, from requestVideoFrameCallback where the browser has it.
  onPresent?(frame: VideoFrameRef<V>, now: number): void
  // How long the outgoing clip keeps its last frame after a boundary, for the seam's crossfade. Read at each
  // boundary, since the pane can change it during a play.
  holdMs?: () => number
}

type Slot<V> = {
  el: V
  transition: number | null
  url: string | null
  ready: boolean
  load: number
  want: number | null
  asked: number | null
  frame: number | null
  rvfc: number | null
}

// Playing, the frame may trail the clock by this much before the source seeks to catch up.
const DRIFT_S = 0.125

// S1: two pooled <video> elements, the clip under the playhead and the next one, each clip fetched whole into a
// Blob. Paused, the source seeks the clip under the playhead; playing, the elements play and the source swaps to the
// preloaded one at each boundary.
export function createS1<V extends VideoLike>(o: S1Options<V>): VideoSource<V> {
  const urls: Urls = o.urls ?? { create: (b) => URL.createObjectURL(b), revoke: (u) => URL.revokeObjectURL(u) }
  const starts = o.timeline.starts
  const last = o.transitions.length - 1
  const slots: Slot<V>[] = []
  let playing = false
  let current: number | null = null
  let released = false
  // A browser that refused one Blob URL loads the rest from their addresses, rather than failing on each.
  let blobsRefused = false

  const transitionAt = (t: number) => {
    let i = 0
    while (i < last && starts[i + 1]! <= t) i++
    return i
  }
  const fps = (i: number) => o.transitions[i]?.T_Clip?.C_Fps ?? 24
  const frameOf = (time: number, i: number) => Math.floor(time * fps(i) + 1e-6)
  const slotFor = (i: number) => slots.find((s) => s.transition === i)
  const timeOf = (s: Slot<V>) => (playing && s.frame !== null ? s.frame : s.el.currentTime)

  const makeSlot = (): Slot<V> => {
    const el = o.video()
    el.muted = true
    el.playsInline = true
    el.preload = "auto"
    const slot: Slot<V> = { el, transition: null, url: null, ready: false, load: 0, want: null, asked: null, frame: null, rvfc: null }
    el.addEventListener("loadeddata", () => {
      slot.ready = true
      if (slot.want !== null) seek(slot, slot.want)
      if (playing && slot.transition === current) play(slot)
    })
    el.addEventListener("seeked", () => {
      if (slot.want !== null && slot.want !== slot.asked) seek(slot, slot.want)
      else slot.want = null
    })
    // Playwright's Linux WebKit refuses some Blob URLs at random, with an error or a stall before the first frame, and
    // plays the same clip over HTTP.
    const refused = () => {
      if (released || slot.transition === null || !slot.url || el.src !== slot.url) return
      const transition = slot.transition
      const want = slot.want ?? slot.asked
      empty(slot)
      slot.transition = transition
      slot.want = want
      blobsRefused = true
      el.src = o.url(transition)
      o.onBlobRefused?.(transition)
    }
    el.addEventListener("error", refused)
    // A Blob's bytes are already in memory, so an element that stalls on one before its first frame is stuck.
    el.addEventListener("stalled", () => {
      if (!slot.ready) refused()
    })
    slots.push(slot)
    return slot
  }

  const watch = (slot: Slot<V>) => {
    const el = slot.el
    if (!el.requestVideoFrameCallback || slot.rvfc !== null) return
    const onFrame = (now: number, meta: { mediaTime: number }) => {
      slot.rvfc = null
      if (released || slot.transition === null) return
      slot.frame = meta.mediaTime
      o.onPresent?.({ el, transition: slot.transition, time: meta.mediaTime }, now)
      if (!el.paused) slot.rvfc = el.requestVideoFrameCallback!(onFrame)
    }
    slot.rvfc = el.requestVideoFrameCallback(onFrame)
  }

  const empty = (slot: Slot<V>) => {
    slot.load++
    slot.ready = false
    slot.want = slot.asked = slot.frame = null
    if (slot.rvfc !== null) slot.el.cancelVideoFrameCallback?.(slot.rvfc)
    slot.rvfc = null
    slot.el.pause()
    if (slot.url) urls.revoke(slot.url)
    slot.url = null
    slot.el.removeAttribute("src")
    slot.el.load()
  }

  // Loads clip i into a free element, or the one not holding the clip under the playhead.
  const load = (i: number): Slot<V> => {
    const slot = slots.find((s) => s.transition === null) ?? (slots.length < 2 ? makeSlot() : slots.find((s) => s.transition !== current)!)
    empty(slot)
    slot.transition = i
    if (blobsRefused) {
      slot.el.src = o.url(i)
      return slot
    }
    const id = slot.load
    o.blob(i).then((blob) => {
      if (released || slot.load !== id || !blob) return
      slot.url = urls.create(blob)
      slot.el.src = slot.url
    })
    return slot
  }

  // One seek in flight per element; the latest target waits for it.
  const seek = (slot: Slot<V>, time: number) => {
    slot.want = time
    if (!slot.ready || slot.el.seeking) return
    slot.asked = time
    slot.frame = null
    slot.el.currentTime = time
  }

  const play = (slot: Slot<V>) => {
    if (!slot.el.paused) return
    watch(slot)
    slot.el.play().then(
      () => watch(slot),
      (e: unknown) => {
        if (!playing || (e as DOMException)?.name !== "NotAllowedError") return
        playing = false
        o.onRefused()
      },
    )
  }

  const prepare = (i: number) => {
    if (i < 0 || i > last || slotFor(i) || !o.transitions[i]?.T_Clip) return
    const slot = load(i)
    seek(slot, 0)
  }

  const enter = (i: number) => {
    current = i
    for (const s of slots) if (s.transition !== i) s.el.pause()
  }

  return {
    prepare,
    frameAt(t) {
      if (released) return null
      const i = transitionAt(t)
      if (!o.transitions[i]?.T_Clip) return null
      const time = (t - starts[i]!) / 1000
      if (i !== current) enter(i)
      const slot = slotFor(i) ?? load(i)
      if (playing) {
        if (t - starts[i]! >= (o.holdMs?.() ?? 0)) prepare(i + 1)
        if (!slot.ready) return null
        play(slot)
        if (!slot.el.seeking && Math.abs(timeOf(slot) - time) > DRIFT_S) seek(slot, time)
        return { el: slot.el, transition: i, time: timeOf(slot) }
      }
      if (!slot.ready || slot.el.seeking || slot.want !== null) {
        seek(slot, time)
        return null
      }
      if (frameOf(slot.el.currentTime, i) !== frameOf(time, i)) {
        seek(slot, time)
        return null
      }
      return { el: slot.el, transition: i, time: slot.el.currentTime }
    },
    setPlaying(next, t) {
      if (released) return
      playing = next
      const i = transitionAt(t)
      enter(i)
      const slot = slotFor(i)
      if (!next) {
        for (const s of slots) s.el.pause()
        if (slot) seek(slot, (t - starts[i]!) / 1000)
        return
      }
      if (!slot) {
        seek(load(i), (t - starts[i]!) / 1000)
        return
      }
      if (slot.ready) play(slot)
      prepare(i + 1)
    },
    decodedBytes() {
      let bytes = 0
      for (const s of slots) {
        const clip = s.transition === null ? undefined : o.transitions[s.transition]?.T_Clip
        if (s.ready && clip) bytes += clip.C_W * clip.C_H * 1.5
      }
      return bytes
    },
    release() {
      released = true
      playing = false
      for (const s of slots) {
        empty(s)
        s.transition = null
      }
    },
  }
}

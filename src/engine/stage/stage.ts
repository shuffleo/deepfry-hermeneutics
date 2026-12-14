import type { LayoutClass } from "@/app/useLayoutClass"
import { axisOf } from "@/model/anchor"
import { cubicBezier } from "@/model/ease"
import { mediaUrl } from "@/model/media"
import { anchorAt, rounds, startOf, type Timeline } from "@/model/timeline"
import { ms, round, type Ms, type Round, type ViewManifest } from "@/model/types"
import type { Settings } from "@/settings/registry"
import type { SettingsStore } from "@/settings/store"
import { decodeWindow } from "../decode"
import { createMediaStore, type MediaStore, type Picture } from "../media"
import { createFrameMeter } from "../meter"
import type { PlayerSnapshot } from "../player"
import type { Capture, EngineMetrics, FrameSource, PresentedFrame, StageInfo } from "../probe"
import { createSpeed, shownAt } from "../scrub"
import { seamAt, seamMix } from "../seam"
import { backingSize, stageTier, type StageTier } from "../tier"
import type { VideoFrameRef, VideoSource } from "../video/source"
import { createS1 } from "../video/s1"
import { createBasePass, type Layer, type Pass } from "./base"
import { createFade } from "./fade"

export type StageDeps = {
  manifest: ViewManifest
  tl: Timeline
  settings: SettingsStore
  snapshot(): PlayerSnapshot
  // play() was refused.
  pause(): void
  // Something changed that the next frame should draw.
  invalidate(): void
}

export type MountedStage = {
  draw(now: number): void
  // Still has work for the next frame: a seek in flight or a seam fading.
  busy(): boolean
  // Runs in the same task as each player change, so play() keeps the user's gesture.
  sync(): void
  tapped(r: Round): void
  // The next draw crossfades from the frame on screen, as a reduced-motion tap's cut does.
  crossfade(ms: number): void
  presented(): readonly PresentedFrame[]
  metrics(): EngineMetrics
  stage(): StageInfo | null
  capture(rows?: number): Capture | null
  reset(): void
  dispose(): void
}

type Frame = { pass: Pass; source: FrameSource; shown: Ms }

// Clips kept fetched ahead of the playhead on phones and tablets; desktops keep every clip.
const TOUCH_CLIPS_AHEAD = 10
// Presented frames kept for the probe: more than one full play at 60 Hz.
const PRESENTED_MAX = 20_000

const fetchBlob = async (url: string, signal: AbortSignal) => {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.blob()
}

export function mountStage(canvas: HTMLCanvasElement, deps: StageDeps): MountedStage {
  const { manifest, tl, settings } = deps
  const mode = manifest.view.V_Mode
  const last = rounds(tl)
  // An opaque context reads black until its first draw, so the stage's poster shows until then.
  canvas.style.visibility = "hidden"
  const base = createBasePass(canvas)
  const fade = createFade(canvas)
  const speed = createSpeed()
  const meter = createFrameMeter()
  const counts = { underruns: 0, blank: 0, waiting: 0, stalled: 0, refusedBlobs: 0, contextLosses: 0, droppedFrom: 0 }
  let presented: PresentedFrame[] = []
  let shown: Frame | null = null
  let drawn: PlayerSnapshot | null = null
  let lost = false
  let dirty = true
  let pending = false
  let fading = false
  // The last frame stood in with thumbs, so the stage draws once more when the scrub slows, even if it stopped.
  let thumbed = false
  let disposed = false
  const recent: Round[] = []
  let windowKey = ""
  let lastSkim: "off" | "on" | "leaving" = "off"
  let fadeNext = 0
  // The widest stage-tier picture drawn so far, which caps the backing store.
  let sourceWidth = Infinity

  const layout = () => (canvas.closest("[data-layout]")?.getAttribute("data-layout") ?? "desktop") as LayoutClass
  const changed = () => {
    dirty = true
    deps.invalidate()
  }

  let tier: StageTier = stageTier(canvas.clientWidth || 1, devicePixelRatio)
  const makeMedia = () =>
    createMediaStore({
      manifest,
      tier,
      fetch: fetchBlob,
      decode: (blob) => createImageBitmap(blob),
      onChange: changed,
    })
  let media: MediaStore<ImageBitmap> = makeMedia()

  const videos = document.createElement("div")
  videos.setAttribute("aria-hidden", "true")
  // Two pixels behind the page, still rendered: WebKit never loads a video under opacity 0, and under a clip-path
  // Firefox settles a paused seek a few frames past its target.
  Object.assign(videos.style, { position: "fixed", left: "0", top: "0", width: "2px", height: "2px", overflow: "hidden", zIndex: "-1", pointerEvents: "none" })
  const s1: VideoSource<HTMLVideoElement> | null =
    mode === "video"
      ? createS1({
          timeline: tl,
          transitions: manifest.transitions,
          blob: (i) => media.clip(i),
          url: (i) => mediaUrl(manifest.transitions[i]!.T_Clip!.C_Src.fwd!),
          video: () => {
            const el = document.createElement("video")
            el.addEventListener("waiting", () => counts.waiting++)
            el.addEventListener("stalled", () => counts.stalled++)
            el.addEventListener("seeked", changed)
            el.addEventListener("loadeddata", changed)
            videos.append(el)
            return el
          },
          onRefused: deps.pause,
          onBlobRefused: () => counts.refusedBlobs++,
          holdMs: () => settings.get()["seam.fadeMs"],
        })
      : null
  if (s1) document.body.append(videos)
  let videoPlaying = false
  let lastVideo: { ref: VideoFrameRef<HTMLVideoElement>; layer: Layer } | null = null

  const style = (s: Readonly<Settings>) => ({ style: s["image.style"], push: s["image.pushScale"] / 100, displace: s["image.displaceAmt"] })
  const layerOf = (p: Picture<ImageBitmap>): Layer => ({ source: p.bitmap, width: p.bitmap.width, height: p.bitmap.height })

  // Image mode, and video mode on a settled frame or while its clip is not ready: a still, or two stills mixed.
  const stillFrame = (at: Ms, s: Readonly<Settings>, standIn: boolean): Frame | null => {
    const { round: r, pos } = anchorAt(tl, at)
    const pick = (r: Round) => (standIn && media.thumb(r)) || media.still(r)
    const a = pick(r)
    if (pos === 0 || r >= last) {
      if (!a) return null
      return { pass: { a: layerOf(a), b: null, mix: 0, ...style(s) }, source: a.tier === "stage" ? "still" : "thumb", shown: startOf(tl, r) }
    }
    const b = pick(round(r + 1))
    if (!a || !b) return null
    const mix = cubicBezier(s["image.ease"])(pos)
    const sharp = a.tier === "stage" && b.tier === "stage"
    return { pass: { a: layerOf(a), b: layerOf(b), mix, ...style(s) }, source: sharp ? "blend" : "thumb", shown: at }
  }

  const videoFrame = (at: Ms, s: Readonly<Settings>, playing: boolean): Frame | null => {
    const ref = s1!.frameAt(at)
    if (!ref) return null
    const clip = manifest.transitions[ref.transition]!.T_Clip!
    const layer: Layer = { source: ref.el, width: clip.C_W, height: clip.C_H, frame: ref.transition * 1e6 + ref.time }
    const start = tl.starts[ref.transition]!
    const prev = lastVideo
    lastVideo = { ref, layer }
    const frame: Frame = { pass: { a: layer, b: null, mix: 0, style: "crossfade", push: 0, displace: 0 }, source: "video", shown: ms(start + ref.time * 1000) }
    fading = false
    if (playing && prev && prev.ref.transition === ref.transition - 1 && prev.ref.el !== ref.el) {
      // MD4 at the boundary into this clip: the outgoing clip holds its last frame while this one fades in.
      const seam = seamAt(undefined, s)
      const mix = seamMix(seam, at - start)
      if (mix < 1) {
        fading = true
        lastVideo = prev
        frame.pass = { ...frame.pass, a: prev.layer, b: layer, mix }
      }
    }
    return frame
  }

  const resize = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    const next = stageTier(w, devicePixelRatio)
    if (next !== tier) {
      tier = next
      media.dispose()
      media = makeMedia()
      media.start()
      windowKey = ""
      sourceWidth = Infinity
    }
    const size = backingSize({ width: w, height: h }, devicePixelRatio, sourceWidth)
    if (canvas.width !== size.width || canvas.height !== size.height) base.setSize(size.width, size.height)
  }

  const follow = (at: Ms) => {
    const r = anchorAt(tl, at).round
    const l = layout()
    const key = `${r}|${l}|${recent.join(",")}`
    if (key === windowKey) return
    windowKey = key
    media.setWindow(decodeWindow({ at: r, layout: l, recent, rounds: last }, settings.get()))
    media.setClipRange(r, l === "desktop" ? Infinity : TOUCH_CLIPS_AHEAD)
  }

  const present = (frame: Frame, requested: Ms, now: number) => {
    if (frame.source !== "thumb" && frame.pass.a.width !== sourceWidth) {
      sourceWidth = frame.pass.a.width
      resize()
    }
    base.draw(frame.pass)
    if (!shown) canvas.style.visibility = ""
    shown = frame
    presented.push({ requested, shown: frame.shown, source: frame.source, ts: now })
    if (presented.length > PRESENTED_MAX) presented = presented.slice(-PRESENTED_MAX / 2)
  }

  // A skim's entry (skim.enterMs) and its fade back to the playhead (skim.leaveMs) start from the frame on screen, as
  // does a crossfade the player asked for. A skim that comes back mid-fade drops the fade at once.
  const crossfades = (snap: PlayerSnapshot, s: Readonly<Settings>, now: number) => {
    const tag = snap.skim?.tag ?? "off"
    const was = lastSkim
    lastSkim = tag
    let ms = fadeNext
    fadeNext = 0
    if (tag === "on" && was !== "on") {
      fade.clear()
      ms ||= s["skim.enterMs"]
    }
    if (tag === "leaving" && was === "on" && s["skim.leave"] === "fade") ms ||= s["skim.leaveMs"]
    if (ms <= 0 || !shown) return
    base.draw(shown.pass)
    fade.start(now, ms)
    dirty = true
  }

  const observer = new ResizeObserver(() => {
    resize()
    changed()
  })
  observer.observe(canvas)
  const unsubscribe = settings.subscribe(changed)
  const onLost = () => {
    lost = true
    counts.contextLosses++
  }
  const onRestored = () => {
    lost = false
    changed()
  }
  canvas.addEventListener("webglcontextlost", onLost)
  canvas.addEventListener("webglcontextrestored", onRestored)
  resize()
  media.start()

  return {
    draw(now) {
      if (disposed || lost) return
      const snap = deps.snapshot()
      const playing = snap.state.tag === "playing"
      if (playing) meter.frame(now)
      else meter.pause()
      const s = settings.get()
      const at = shownAt(snap, { leave: s["skim.leave"], leaveMs: s["skim.leaveMs"], ease: s["scrub.tapEase"] }, now)
      const anchor = anchorAt(tl, at)
      // A skim over playback draws stills, since the clip's elements stay with the playhead. Thumbs and stills also
      // stand in while the shown position crosses frames faster than seeks can follow (TL15).
      const skimming = at !== snap.at
      const fast = speed(now, axisOf(anchor)) > s["scrub.thumbAboveFps"]
      const settled = anchor.pos === 0 && (!playing || skimming)
      // A settled frame always draws sharp, though the speed still remembers the motion that brought it there.
      const standIn = fast && !settled
      if (!standIn) follow(at)
      crossfades(snap, s, now)
      fade.step(now)
      const leavingByScrub = snap.skim?.tag === "leaving" && s["skim.leave"] === "scrub"
      if (snap === drawn && !dirty && !pending && !fading && !leavingByScrub && !(thumbed && !standIn)) return
      drawn = snap
      dirty = false
      // A settle wants its frame's still next, as a tap does, whatever brought it there.
      if (settled && !playing && media.still(anchor.round)?.tier !== "stage") media.jump(anchor.round)
      // Settled on a still, the clip leaving it loads, so Play starts on video.
      if (s1 && settled && !playing && anchor.round < last) s1.prepare(anchor.round - 1)
      const fromVideo = !!s1 && !settled && !(playing && skimming) && !fast
      let frame = fromVideo ? videoFrame(at, s, playing) : null
      pending = fromVideo && !frame
      if (fromVideo && !frame && playing) counts.underruns++
      frame ??= stillFrame(at, s, standIn)
      if (!frame) {
        counts.blank++
        return
      }
      if (frame.source === "thumb") counts.underruns++
      thumbed = standIn
      present(frame, at, now)
    },
    busy: () => dirty || pending || fading || thumbed || fade.active(),
    sync() {
      if (!s1) return
      const { state, at } = deps.snapshot()
      const playing = state.tag === "playing"
      if (playing === videoPlaying) return
      videoPlaying = playing
      s1.setPlaying(playing, at)
    },
    tapped(r) {
      recent.push(r)
      if (recent.length > 12) recent.shift()
      media.jump(r)
    },
    crossfade(ms) {
      fadeNext = ms
      changed()
    },
    presented: () => presented,
    metrics: () => ({
      decodedBytes: media.decodedBytes() + (s1?.decodedBytes() ?? 0),
      dropped: meter.dropped() - counts.droppedFrom,
      underruns: counts.underruns,
      blank: counts.blank,
      waiting: counts.waiting,
      stalled: counts.stalled,
      refusedBlobs: counts.refusedBlobs,
      contextLosses: counts.contextLosses,
    }),
    stage: () =>
      shown && {
        tier,
        source: { width: shown.pass.a.width, height: shown.pass.a.height },
        backing: { width: canvas.width, height: canvas.height },
      },
    capture: (rows) => (shown && !lost ? base.capture(shown.pass, rows) : null),
    reset() {
      presented = []
      Object.assign(counts, { underruns: 0, blank: 0, waiting: 0, stalled: 0, droppedFrom: meter.dropped() })
    },
    dispose() {
      disposed = true
      observer.disconnect()
      unsubscribe()
      canvas.removeEventListener("webglcontextlost", onLost)
      canvas.removeEventListener("webglcontextrestored", onRestored)
      s1?.release()
      videos.remove()
      media.dispose()
      fade.clear()
      base.dispose()
      canvas.style.visibility = ""
    },
  }
}

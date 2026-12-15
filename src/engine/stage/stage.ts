import type { LayoutClass } from "@/app/useLayoutClass"
import { axisOf } from "@/model/anchor"
import { cubicBezier } from "@/model/ease"
import type { Point } from "@/model/geometry"
import { anchorAt, rounds, startOf, type Timeline } from "@/model/timeline"
import { round, type Ms, type Round, type ViewManifest } from "@/model/types"
import type { Settings } from "@/settings/registry"
import type { SettingsStore } from "@/settings/store"
import { decodeWindow } from "../decode"
import { createMediaStore, type MediaStore, type Picture } from "../media"
import { createFrameMeter } from "../meter"
import type { PlayerSnapshot } from "../player"
import type { Capture, EngineMetrics, FrameSource, OverlayInfo, PresentedFrame, StageInfo } from "../probe"
import { createSpeed, shownAt } from "../scrub"
import { backingSize, stageTier, type StageTier } from "../tier"
import { createZoomTier, needsZoom } from "../zoomTier"
import { createBasePass, type Layer, type Pass } from "./base"
import { createFade } from "./fade"
import { createHoverField, createHoverPass, type HoverConfig } from "./hover"
import { createLensPass, type LensStyle, type LensView } from "./loupe"

export type StageDeps = {
  manifest: ViewManifest
  tl: Timeline
  settings: SettingsStore
  snapshot(): PlayerSnapshot
  // Something changed that the next frame should draw.
  invalidate(): void
}

// What the app draws over the picture: the loupe's lens, and the fine pointer for the hover cue, both in frame units.
export type StageInput = { lens: LensView | null; pointer: Point | null }

export type MountedStage = {
  input(next: StageInput): void
  draw(now: number): void
  // Still has work for the next frame: a crossfade, the hover trail, or a frame that thumbs stood in for.
  busy(): boolean
  tapped(r: Round): void
  // The next draw crossfades from the frame on screen, as a reduced-motion tap's cut does.
  crossfade(ms: number): void
  presented(): readonly PresentedFrame[]
  metrics(): EngineMetrics
  stage(): StageInfo | null
  capture(rows?: number): Capture | null
  overlays(): OverlayInfo
  reset(): void
  dispose(): void
}

type Frame = { pass: Pass; source: FrameSource; shown: Ms }

// Presented frames kept for the probe: more than one full play at 60 Hz.
const PRESENTED_MAX = 20_000
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

const fetchBlob = async (url: string, signal: AbortSignal) => {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.blob()
}

export function mountStage(canvas: HTMLCanvasElement, deps: StageDeps): MountedStage {
  const { manifest, tl, settings } = deps
  const last = rounds(tl)
  // An opaque context reads black until its first draw, so the stage's poster shows until then.
  canvas.style.visibility = "hidden"
  const base = createBasePass(canvas)
  const fade = createFade(canvas)
  const speed = createSpeed()
  const meter = createFrameMeter()
  const counts = { underruns: 0, blank: 0, contextLosses: 0, droppedFrom: 0 }
  let presented: PresentedFrame[] = []
  let shown: Frame | null = null
  let drawn: PlayerSnapshot | null = null
  let lost = false
  let dirty = true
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
  // MD8: one zoom frame decoded on phones and tablets, two on desktops.
  const zoomTier = createZoomTier({
    manifest,
    keep: layout() === "desktop" ? 2 : 1,
    fetch: fetchBlob,
    decode: (blob) => createImageBitmap(blob),
    onChange: changed,
  })
  const lensPass = createLensPass(base, canvas)
  const hoverPass = createHoverPass(base)
  const field = createHoverField()
  const reduced = matchMedia(REDUCED_MOTION)
  let input: StageInput = { lens: null, pointer: null }
  let overlaysDirty = false
  let hoverAt = 0
  let lensInfo: OverlayInfo["lens"] = null
  let hoverDrawn = false

  const style = (s: Readonly<Settings>) => ({ style: s["image.style"], push: s["image.pushScale"] / 100, displace: s["image.displaceAmt"] })
  const layerOf = (p: Picture<ImageBitmap>): Layer => ({ source: p.bitmap, width: p.bitmap.width, height: p.bitmap.height })

  // A still, or two stills mixed.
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
  }

  const lensShows = (lens: LensView | null): lens is LensView => !!lens && lens.scale > 0 && lens.opacity > 0
  // HV1: fine pointers only (the app sends no pointer otherwise), off while the loupe shows and under reduced motion.
  const hoverOn = () => settings.get()["hover.enabled"] && !reduced.matches && !lensShows(input.lens)
  const hoverConfig = (s: Readonly<Settings>): HoverConfig => ({ grid: s["hover.grid"], radius: s["hover.radius"], strength: s["hover.strength"], trail: s["hover.trail"] })
  const lensStyle = (s: Readonly<Settings>): LensStyle => ({
    rimPx: s["loupe.rimPx"],
    rimColor: s["loupe.rimColor"],
    shadow: s["loupe.shadow"],
    highlight: s["loupe.highlight"],
    crosshair: s["loupe.crosshair"],
  })

  // LP8: on a settled frame the lens samples the zoom tier once it is worth loading (MD8) and has arrived; until then,
  // and while the picture moves, the stage's own picture. The round is the one on screen, which a skim moves off the
  // playhead.
  const zoomFor = (frame: Frame, lens: LensView, settled: boolean): ImageBitmap | null => {
    if (!settled || frame.source !== "still") return null
    const r = anchorAt(tl, frame.shown).round
    const nativeWidth = manifest.frames[r - 1]?.F_NatW ?? 0
    if (!needsZoom({ backingWidth: canvas.width, zoom: lens.zoom, stageWidth: frame.pass.a.width, nativeWidth })) return null
    zoomTier.want(r)
    return zoomTier.picture(r)
  }

  const drawOverlays = (frame: Frame, settled: boolean, now: number) => {
    overlaysDirty = false
    const s = settings.get()
    const lens = lensShows(input.lens) ? input.lens : null
    const zoom = lens ? zoomFor(frame, lens, settled) : null
    lensPass.update(lens, lensStyle(s), zoom, { width: canvas.width, height: canvas.height }, canvas.clientWidth)
    if (!lens) lensInfo = null
    else {
      const settledAt = settled ? (lensInfo?.settledAt ?? now) : null
      const zoomAt = settledAt !== null && zoom ? (lensInfo?.zoomAt ?? now) : null
      lensInfo = { ...lens, source: zoom ? "zoom" : "stage", settledAt, zoomAt }
    }

    // The trail fades in wall time, so a slow renderer clears it as soon as a fast one; a push from rest restarts the
    // clock in input().
    if (hoverOn()) field.step(Math.max(0, now - hoverAt), hoverConfig(s))
    else field.clear()
    hoverAt = now
    hoverDrawn = field.energy() > 0
    hoverPass.update(hoverDrawn ? field : null, s["hover.aberration"])
  }

  const present = (frame: Frame, requested: Ms, now: number, settled: boolean) => {
    if (frame.source !== "thumb" && frame.pass.a.width !== sourceWidth) {
      sourceWidth = frame.pass.a.width
      resize()
    }
    drawOverlays(frame, settled, now)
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
    input(next) {
      const moved = next.pointer && (next.pointer.x !== input.pointer?.x || next.pointer.y !== input.pointer?.y)
      input = next
      if (!next.pointer) field.leave()
      else if (moved && hoverOn()) {
        if (field.energy() === 0) hoverAt = performance.now()
        field.move(next.pointer, hoverConfig(settings.get()))
      }
      overlaysDirty = true
      deps.invalidate()
    },
    draw(now) {
      if (disposed || lost) return
      const snap = deps.snapshot()
      const playing = snap.state.tag === "playing"
      if (playing) meter.frame(now)
      else meter.pause()
      const s = settings.get()
      const at = shownAt(snap, { leave: s["skim.leave"], leaveMs: s["skim.leaveMs"], ease: s["scrub.tapEase"] }, now)
      const anchor = anchorAt(tl, at)
      // Thumbs stand in while the shown position crosses frames faster than stills can follow (TL15).
      const skimming = at !== snap.at
      const fast = speed(now, axisOf(anchor)) > s["scrub.thumbAboveFps"]
      const settled = anchor.pos === 0 && (!playing || skimming)
      // A settled frame always draws sharp, though the speed still remembers the motion that brought it there.
      const standIn = fast && !settled
      if (!standIn) follow(at)
      crossfades(snap, s, now)
      fade.step(now)
      const leavingByScrub = snap.skim?.tag === "leaving" && s["skim.leave"] === "scrub"
      if (snap === drawn && !dirty && !leavingByScrub && !(thumbed && !standIn)) {
        // Only the overlays moved: draw the same picture under them, without counting a new frame.
        if (shown && (overlaysDirty || field.energy() > 0)) {
          drawOverlays(shown, settled, now)
          base.draw(shown.pass)
        }
        return
      }
      drawn = snap
      dirty = false
      // A settle wants its frame's still next, as a tap does, whatever brought it there.
      if (settled && !playing && media.still(anchor.round)?.tier !== "stage") media.jump(anchor.round)
      const frame = stillFrame(at, s, standIn)
      if (!frame) {
        counts.blank++
        return
      }
      if (frame.source === "thumb") counts.underruns++
      thumbed = standIn
      present(frame, at, now, settled)
    },
    busy: () => dirty || thumbed || fade.active() || field.energy() > 0,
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
      decodedBytes: media.decodedBytes() + zoomTier.decodedBytes(),
      dropped: meter.dropped() - counts.droppedFrom,
      underruns: counts.underruns,
      blank: counts.blank,
      contextLosses: counts.contextLosses,
    }),
    stage: () =>
      shown && {
        tier,
        source: { width: shown.pass.a.width, height: shown.pass.a.height },
        backing: { width: canvas.width, height: canvas.height },
      },
    capture: (rows) => (shown && !lost ? base.capture(shown.pass, rows) : null),
    overlays: () => ({ lens: lensInfo, hover: { on: hoverOn(), energy: field.energy(), drawn: hoverDrawn } }),
    reset() {
      presented = []
      Object.assign(counts, { underruns: 0, blank: 0, droppedFrom: meter.dropped() })
    },
    dispose() {
      disposed = true
      observer.disconnect()
      unsubscribe()
      canvas.removeEventListener("webglcontextlost", onLost)
      canvas.removeEventListener("webglcontextrestored", onRestored)
      media.dispose()
      zoomTier.dispose()
      lensPass.dispose()
      hoverPass.dispose()
      fade.clear()
      base.dispose()
      canvas.style.visibility = ""
    },
  }
}

import type { Device } from "@/app/arrangement"
import { cubicBezier, type Ease } from "@/model/ease"
import { FIT, stageCover, type Point, type View2D } from "@/model/geometry"
import { anchorAt, startOf, type Timeline } from "@/model/timeline"
import { round, type Ms, type Round, type ViewManifest } from "@/model/types"
import type { Settings } from "@/settings/registry"
import type { SettingsStore } from "@/settings/store"
import { fadeMs } from "../config"
import { done, fadeTo, sharesAt, still, targetOf, type Crossfade, type Share } from "../crossfade"
import { decodeWindow } from "../decode"
import { createMediaStore, type MediaStore, type Picture } from "../media"
import { createFrameMeter } from "../meter"
import type { PlayerSnapshot, ScrubMotion } from "../player"
import type { Capture, EngineMetrics, FrameSource, OverlayInfo, PresentedFrame, StageInfo } from "../probe"
import { shownAt } from "../speed"
import { backingSize, stageTier, tierAfterResize, type StageTier } from "../tier"
import { createZoomTier, needsZoom } from "../zoomTier"
import { createBasePass, mainLayer, type Layer, type Pass } from "./base"
import { decodeOffThread, fetchChunks } from "./decodeOffThread"
import { createHoverField, createHoverPass, type HoverConfig } from "./hover"
import { createLensPass, type LensStyle, type LensView } from "./loupe"

export type StageDeps = {
  manifest: ViewManifest
  timeline(): Timeline
  settings: SettingsStore
  motion(): Readonly<ScrubMotion>
  reducedMotion(): boolean
  snapshot(): PlayerSnapshot
  // Something changed that the next frame should draw.
  invalidate(): void
}

// What the app draws over the picture: the loupe's lens, and the fine pointer for the hover cue, both in frame units;
// and the touch zoom the picture and both of them are drawn through, with whether fingers hold it.
export type StageInput = { lens: LensView | null; pointer: Point | null; view: View2D; touching: boolean }

export type MountedStage = {
  input(next: StageInput): void
  draw(now: number): void
  // Still has work for the next frame: a crossfade, the hover trail, or a frame that thumbs stood in for.
  busy(): boolean
  tapped(r: Round): void
  presented(): readonly PresentedFrame[]
  metrics(): EngineMetrics
  stage(): StageInfo | null
  capture(rows?: number): Capture | null
  freezePicture(): HTMLCanvasElement | null
  overlays(): OverlayInfo
  reset(): void
  dispose(): void
}

type Frame = { pass: Pass; source: FrameSource; shown: Ms; layers: Share[] }

// Presented frames kept for the probe: more than one full play at 60 Hz.
const PRESENTED_MAX = 20_000
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

const fetchBlob = async (url: string, signal: AbortSignal) => {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.blob()
}

const LINEAR: Ease = [0, 0, 1, 1]

// One easing function per curve, as the pane hands over a new array only when the curve changes.
function easing() {
  let made: { ease: Ease; fn: (t: number) => number } | null = null
  return (ease: Ease) => {
    if (made?.ease !== ease) made = { ease, fn: cubicBezier(ease) }
    return made.fn
  }
}

export function mountStage(canvas: HTMLCanvasElement, deps: StageDeps): MountedStage {
  const { manifest, settings } = deps
  const last = manifest.view.V_Rounds
  // An opaque context reads black until its first draw, so the stage's poster shows until then.
  canvas.style.visibility = "hidden"
  const cover = stageCover(manifest.view)
  const base = createBasePass(canvas, cover)
  const ease = easing()
  let fade: Crossfade | null = null
  const meter = createFrameMeter()
  const counts = { underruns: 0, blank: 0, contextLosses: 0, droppedFrom: 0 }
  let presented: PresentedFrame[] = []
  let shown: Frame | null = null
  let drawn: PlayerSnapshot | null = null
  let lost = false
  let dirty = true
  let disposed = false
  const recent: Round[] = []
  let windowKey = ""
  let lastSkim: "off" | "on" | "leaving" = "off"
  let lastDraw = 0
  // The widest stage-tier picture drawn so far, which caps the backing store.
  let sourceWidth = Infinity

  const device = () => (canvas.closest("[data-device]")?.getAttribute("data-device") ?? "desktop") as Device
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
    keep: device() === "desktop" ? 2 : 1,
    fetch: fetchChunks,
    decode: decodeOffThread,
    onChange: changed,
  })
  const lensPass = createLensPass(base, canvas, cover)
  const hoverPass = createHoverPass(base)
  const field = createHoverField()
  const reduced = matchMedia(REDUCED_MOTION)
  let input: StageInput = { lens: null, pointer: null, view: FIT, touching: false }
  let overlaysDirty = false
  let hoverAt = 0
  let lensInfo: OverlayInfo["lens"] = null
  let hoverDrawn = false
  let planeInfo: OverlayInfo["view"] = { ...FIT, source: "stage", zoomAt: null }
  let planeZoom: ImageBitmap | null = null
  let zoomWaiting = false

  const layerOf = (p: Picture<ImageBitmap>): Layer => ({ source: p.bitmap, width: p.bitmap.width, height: p.bitmap.height })
  const pick = (r: Round) => media.still(r)

  // The crossfade's stills at `now`. A share whose picture has not arrived drops out and the rest make up its weight.
  const mixFrame = (c: Crossfade, tl: Timeline, s: Readonly<Settings>, now: number): Frame | null => {
    const shares = sharesAt(c, now, ease(s["image.ease"]))
    const drawn = shares.flatMap((share) => {
      const p = pick(share.round)
      return p && share.weight > 0 ? [{ share, p }] : []
    })
    const target = drawn.find((d) => d.share.round === targetOf(c))
    if (!target && shares.at(-1)!.weight > 0) return null
    if (!drawn.length) return null
    const sum = drawn.reduce((total, d) => total + d.share.weight, 0)
    const layers = drawn.map((d) => ({ round: d.share.round, weight: d.share.weight / sum }))
    // The target's picture names the frame: a stage still, mixed with others or alone, or a thumb standing in. A fade's
    // first frame gives the target no weight yet, and the picture it leaves names it.
    const named = target ?? drawn.at(-1)!
    const source: FrameSource = named.p.tier !== "stage" ? "thumb" : drawn.length > 1 || !target ? "blend" : "still"
    return {
      pass: { layers: drawn.map((d, i) => ({ layer: layerOf(d.p), weight: layers[i]!.weight })) },
      source,
      shown: startOf(tl, targetOf(c)),
      layers,
    }
  }

  // MD1: how long the stage takes to reach a new frame. A skim's moves cut, its entry takes skim.enterMs and its fade
  // back skim.leaveMs; everything else crossfades over image.fadeMs.
  const fadeFor = (skimTag: "off" | "on" | "leaving", s: Readonly<Settings>, motion: Readonly<ScrubMotion>) => {
    if (skimTag === "on") return lastSkim === "on" ? 0 : motion.skimEnterMs
    if (skimTag === "leaving") return motion.skim.leave === "fade" ? motion.skim.leaveMs : 0
    return fadeMs(s, deps.reducedMotion())
  }

  const resize = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    const next = tierAfterResize(tier, w, devicePixelRatio)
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

  // The window around the frame the stage is heading to, with the stills it is still fading out.
  const follow = (r: Round, mixing: readonly Round[]) => {
    const d = device()
    const pinned = [...new Set(mixing)].filter(frame => frame !== r)
    const key = `${r}|${d}|${recent.join(",")}|${pinned.join(",")}`
    if (key === windowKey) return
    windowKey = key
    const window = new Set([...decodeWindow({ at: r, device: d, recent, rounds: last }, settings.get()), ...pinned])
    const prioritized = [...window].sort((a, b) => Math.abs(a - r) - Math.abs(b - r)).map(round)
    media.setWindow(prioritized)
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

  // LP8, MD5: on a settled frame the lens and the touch zoom sample the zoom tier once `magnified` needs it (MD8) and
  // it has arrived; until then, and while the picture moves, the stage's own picture. The round is the one on screen,
  // which a skim moves off the playhead.
  const zoomFor = (frame: Frame, magnified: number, settled: boolean): ImageBitmap | null => {
    if (!settled || frame.source !== "still") return null
    const r = frame.layers.at(-1)!.round
    const nativeWidth = manifest.frames[r - 1]?.F_NatW ?? 0
    if (!needsZoom({ backingWidth: canvas.width, zoom: magnified, stageWidth: mainLayer(frame.pass).width, nativeWidth })) return null
    zoomTier.want(r)
    const picture = zoomTier.picture(r)
    if (!picture) zoomWaiting = true
    return picture
  }

  // ZM1: the plane is drawn through the touch zoom, from the zoom tier once its scale needs one. Its first draw uploads
  // the whole native-size picture, which can take a slow phone several frames, so it comes on screen only while no
  // finger is down and then stays through the gestures after.
  const plane = (frame: Frame, settled: boolean, now: number): Pass => {
    const view = input.view
    const wanted = view.scale > 1 ? zoomFor(frame, view.scale, settled) : null
    const zoom = wanted && (!input.touching || wanted === planeZoom) ? wanted : null
    planeZoom = zoom
    planeInfo = { ...view, source: zoom ? "zoom" : "stage", zoomAt: zoom ? (planeInfo.zoomAt ?? now) : null }
    base.setView(view)
    return zoom ? { layers: [{ layer: { source: zoom, width: zoom.width, height: zoom.height }, weight: 1 }] } : frame.pass
  }

  const drawOverlays = (frame: Frame, settled: boolean, now: number) => {
    overlaysDirty = false
    const s = settings.get()
    const lens = lensShows(input.lens) ? input.lens : null
    const zoom = lens ? zoomFor(frame, lens.zoom * input.view.scale, settled) : null
    lensPass.update(lens, lensStyle(s), zoom, { width: canvas.width, height: canvas.height }, canvas.clientWidth, input.view)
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

  // The picture under its overlays. MD5: while the frame on screen waits for its zoom tier, the preload of the other
  // frames stands aside for it.
  const paint = (frame: Frame, settled: boolean, now: number) => {
    zoomWaiting = false
    drawOverlays(frame, settled, now)
    base.draw(plane(frame, settled, now))
    media.standAside(zoomWaiting)
  }

  const present = (frame: Frame, requested: Ms, now: number, settled: boolean) => {
    const width = mainLayer(frame.pass).width
    if (frame.source !== "thumb" && width !== sourceWidth) {
      sourceWidth = width
      resize()
    }
    paint(frame, settled, now)
    if (!shown) canvas.style.visibility = ""
    shown = frame
    presented.push({ requested, shown: frame.shown, source: frame.source, layers: frame.layers, ts: now })
    if (presented.length > PRESENTED_MAX) presented = presented.slice(-PRESENTED_MAX / 2)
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
      lastDraw = now
      const snap = deps.snapshot()
      const tl = deps.timeline()
      const tag = snap.state.tag
      const playing = tag === "playing"
      if (playing) meter.frame(now)
      else meter.pause()
      const s = settings.get()
      const motion = deps.motion()
      const at = shownAt(snap, { leave: motion.skim.leave, leaveMs: motion.skim.leaveMs, ease: motion.race?.ease ?? LINEAR }, now)
      const anchor = anchorAt(tl, at)
      const skimTag = snap.skim?.tag ?? "off"
      // TL3: the stage shows the round under the shown position, and moves to another by crossfading to it.
      const resting = tag === "paused" || tag === "ended" || tag === "loading"
      // Always prefer the sharpest available image, including long-press shuttling.
      // Keep decoding ahead during motion; only use a thumbnail when the still is not yet ready.
      const target = anchor.round
      // Retain the outgoing frame and the skim's playhead while adding the new target.
      // Retiring either before the fade is established can replace it with a thumbnail.
      const behind = skimTag === "off" ? [] : [anchorAt(tl, snap.at).round]
      const outgoing = fade ? [targetOf(fade), ...(fade.tag === "fading" ? fade.from.map(f => f.round) : [])] : []
      // Establish the decode window even before the target arrives.
      follow(target, [...outgoing, ...behind])
      if (!fade || targetOf(fade) !== target) {
        if (pick(target)) {
          const length = fade ? fadeFor(skimTag, s, motion) : 0
          // Playback reaches frame r at its start: a draw that lands later starts the crossfade as late as it is,
          // so frame r is fully shown image.fadeMs after its start whatever the display's frame rate.
          const late = playing && skimTag === "off" ? Math.max(0, at - startOf(tl, target)) : 0
          fade = fadeTo(fade ?? still(target), target, now - Math.min(late, length), length, ease(s["image.ease"]))
          dirty = true
        }
      }
      lastSkim = skimTag
      if (!fade) {
        counts.blank++
        return
      }
      const settled = done(fade, now) && (resting || skimTag === "on")
      follow(target, [...(fade.tag === "fading" ? fade.from.map((f) => f.round) : []), ...behind])
      const fading = !done(fade, now)
      // A fade that has just run out still draws once more, as the still it ends on.
      if (snap === drawn && !dirty && fade.tag === "still") {
        // Only the overlays or the touch zoom moved: draw the same picture under them, without counting a new frame.
        if (shown && (overlaysDirty || field.energy() > 0)) paint(shown, settled, now)
        return
      }
      drawn = snap
      dirty = false
      if (fade.tag === "fading" && !fading) fade = still(target)
      // A stage at rest wants its frame's still next, as a tap does, whatever brought it there.
      if (resting && media.still(target)?.tier !== "stage") media.jump(target)
      const frame = mixFrame(fade, tl, s, now)
      if (!frame) {
        counts.blank++
        return
      }
      if (frame.source === "thumb") counts.underruns++
      present(frame, at, now, settled)
    },
    busy: () => dirty || (!!fade && !done(fade, lastDraw)) || field.energy() > 0,
    tapped(r) {
      recent.push(r)
      if (recent.length > 12) recent.shift()
      media.jump(r)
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
        source: { width: mainLayer(shown.pass).width, height: mainLayer(shown.pass).height },
        backing: { width: canvas.width, height: canvas.height },
      },
    capture: (rows) => (shown && !lost ? base.capture(shown.pass, rows) : null),
    freezePicture() {
      if (!shown || lost || disposed || !canvas.width || !canvas.height) return null
      const copy = document.createElement("canvas")
      const scale = Math.min(1, 1200 / Math.max(canvas.width, canvas.height))
      copy.width = Math.max(1, Math.round(canvas.width * scale))
      copy.height = Math.max(1, Math.round(canvas.height * scale))
      const ctx = copy.getContext("2d")
      if (!ctx) return null
      // WebGL clears the drawing buffer after compositing. Paint and copy in
      // the same task, so a preserved source never turns into a black image.
      const tag = deps.snapshot().state.tag
      paint(shown, tag === "paused" || tag === "ended" || tag === "loading", performance.now())
      ctx.drawImage(canvas, 0, 0, copy.width, copy.height)
      return copy
    },
    overlays: () => ({ lens: lensInfo, hover: { on: hoverOn(), energy: field.energy(), drawn: hoverDrawn }, view: planeInfo }),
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
      base.dispose()
      canvas.style.visibility = ""
    },
  }
}

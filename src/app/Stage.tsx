import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react"
import type { Player } from "@/engine/player"
import { ms } from "@/model/types"
import { STAGE_ASPECT } from "@/model/geometry"
import { posterOf } from "@/engine/poster"
import { Display } from "@/kit/ui/display"
import { anchorAt, rounds, type Timeline } from "@/model/timeline"
import { useEditor } from "./context"
import { inSlot } from "./parts"
import { OVERLAYS } from "./stage/overlays"
import { useStageGestures } from "./StageGestures"
import { settingsStore } from "@/settings/store"
import { freezeMix, freezeScreen, type SourceMix } from "./sourceMix"
import { VcrEffect } from "./VcrEffect"
import { FallbackPicture } from "./FallbackPicture"

// Under the canvas and over the screen's black, inside the screen's isolated stacking context.
const POSTER: CSSProperties = { position: "absolute", inset: 0, zIndex: -1 }

// AX2: the round under the playhead, updated only once it settles, so a screen reader is not read every frame.
function useSettledRound(player: Player, timeline: Timeline) {
  const settled = useRef(1)
  const read = () => {
    const { state, at } = player.snapshot()
    if (state.tag === "paused") settled.current = anchorAt(timeline, at).round
    else if (state.tag === "ended") settled.current = rounds(timeline)
    return settled.current
  }
  return useSyncExternalStore(player.subscribe, read, read)
}

// The stage is the kit's fixed-aspect Display: a figure whose visually hidden caption names the round (AX2).
export function Stage() {
  const { manifest, timeline, player, sourceTransition, onStageReady } = useEditor()
  const round = useSettledRound(player, timeline)
  const canvas = useRef<HTMLCanvasElement>(null)
  const region = useRef<HTMLDivElement>(null)
  const [fallback, setFallback] = useState(false)
  const mix = useRef<SourceMix | null>(null)
  const playerRef = useRef(player)
  playerRef.current = player
  // A new renderer does not restart the VCR attack.
  const capture = useCallback(() => freezeScreen(playerRef.current, region.current?.querySelector<HTMLElement>('[data-kit="display-screen"]') ?? null), [])
  // Freeze the outgoing pixels before the manifest/canvas is replaced. A
  // quickly interrupted handoff freezes the actual intermediate image instead.
  useLayoutEffect(() => {
    const pending = sourceTransition
    if (!pending || pending.target || mix.current?.token === pending.token) return
    const outgoing = mix.current ? freezeMix(mix.current, performance.now()) : capture()
    if (!outgoing) { mix.current = null; return }
    const settings = settingsStore().get()
    mix.current = { token: pending.token, outgoing, duration: settings["vcr.sourceFadeMs"], ease: settings["vcr.ease"] }
  }, [sourceTransition, capture])
  useLayoutEffect(() => {
    const node = canvas.current!
    const unmount = player.mount(node)
    const needsFallback = node.dataset.stageFallback !== undefined
    if (needsFallback) node.style.visibility = "hidden"
    setFallback(needsFallback)
    return unmount
  }, [player])
  // Commit recovery only after the selected source has actual pixels in the display.
  // A decoded stage-quality poster is a valid backup if the renderer stalls.
  useLayoutEffect(() => {
    const transition = sourceTransition
    if (!transition?.target || transition.target !== manifest.view.V_Key) return
    let raf = 0
    let readyFrames = 0
    const start = performance.now()
    const check = (now: number) => {
      const node = canvas.current
      const screen = region.current
      const onFallback = node?.dataset.stageFallback !== undefined
      const full = screen?.querySelector<HTMLImageElement>('[data-part="fallback-picture"] img')
      const poster = screen?.querySelector<HTMLImageElement>('[data-part="poster"]')
      const hasPoster = !!(poster?.complete && poster.naturalWidth)
      // A decoded stage-quality poster is real, renderable source imagery.
      // The zoom master and WebGL textures can finish behind it, instead
      // of holding the snow at full strength during cold renderer setup.
      const ready = hasPoster || (onFallback
        ? !!(full?.complete && full.naturalWidth)
        : !!node && node.style.visibility !== "hidden" && (player.hasStagePicture?.() ?? true))
      readyFrames = ready ? readyFrames + 1 : 0
      if (readyFrames >= 2 || now - start > 15000) {
        const active = mix.current
        if (active?.token === transition.token) {
          const incoming = capture()
          if (incoming) {
            active.incoming = incoming
            active.readyAt = performance.now()
          }
        }
        // Recovery and the real image crossfade begin together, only after new
        // stage pixels exist. The overlay remains until both have completed.
        onStageReady?.(transition.token)
      } else raf = requestAnimationFrame(check)
    }
    raf = requestAnimationFrame(check)
    return () => cancelAnimationFrame(raf)
  }, [manifest, player, sourceTransition, onStageReady, capture])
  useStageGestures(region)
  // The poster fills the screen until the canvas draws, which waits on WebGL and a fetched, decoded still; the canvas
  // stays hidden till then.
  const poster = posterOf(manifest, timeline, ms(0))

  const { V_Rounds } = manifest.view
  const alt = manifest.frames[round - 1]?.F_Alt
  const caption = `Round ${round} of ${V_Rounds}.${alt ? ` ${alt}` : ""}`
  const imageOverlays = inSlot(OVERLAYS, "image")
  const stageOverlays = inSlot(OVERLAYS, "stage")

  return (
    <div ref={region} data-region="stage">
      <Display aspect={`${STAGE_ASPECT.w} / ${STAGE_ASPECT.h}`} label={caption}>
        {poster && <img key={poster} data-part="poster" src={poster} alt="" decoding="sync" style={POSTER} />}
        {fallback && <FallbackPicture />}
        <canvas data-part="stage-canvas" key={manifest.view.V_Key} ref={canvas} />
        {imageOverlays.length > 0 && (
          <div data-layer="image">
            {imageOverlays.map(({ order, Component }) => (
              <Component key={order} />
            ))}
          </div>
        )}
        <VcrEffect mix={mix} capture={capture} />
      </Display>
      {stageOverlays.length > 0 && (
        <div data-layer="stage">
          {stageOverlays.map(({ order, Component }) => (
            <Component key={order} />
          ))}
        </div>
      )}
    </div>
  )
}

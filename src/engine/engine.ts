import { FIT } from "@/model/geometry"
import { isRunning, player, positionOf, retime, type PlayerContext, type PlayerEvent, type PlayerState } from "@/model/player"
import { skim, type Skim, type SkimEvent } from "@/model/skim"
import { buildTimeline } from "@/model/timeline"
import type { ViewManifest } from "@/model/types"
import type { Settings } from "@/settings/registry"
import { settingsStore, type SettingsStore } from "@/settings/store"
import { rafClock, type Clock } from "./clock"
import { noScrub, playerConfig, skimConfig } from "./config"
import type { Player, PlayerSnapshot, ScrubMotion, ScrubSource, TransportEvent } from "./player"
import type { EngineMetrics, EngineProbe } from "./probe"
import { mountStage, type MountedStage, type StageInput } from "./stage/stage"
import { transportEvents } from "./transport"

export type PlayerOptions = { clock?: Clock; settings?: SettingsStore; reducedMotion?: () => boolean; scrub?: ScrubSource }

const metricsOf = new WeakMap<Player, () => EngineMetrics | null>()
const inputOf = new WeakMap<Player, (patch: Partial<StageInput>) => void>()

let reducedQuery: MediaQueryList | null | undefined
const prefersReducedMotion = () => {
  reducedQuery ??= typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null
  return !!reducedQuery?.matches
}

type Made = { values: Readonly<Settings>; motion: Readonly<ScrubMotion>; reduced: boolean; ctx: PlayerContext }

export function createPlayer(
  manifest: ViewManifest,
  { clock = rafClock, settings = settingsStore(), reducedMotion = prefersReducedMotion, scrub = noScrub }: PlayerOptions = {},
): Player {
  const rounds = manifest.view.V_Rounds
  const make = (values: Readonly<Settings>, motion: Readonly<ScrubMotion>, reduced: boolean, prev?: Made): Made => {
    const frameMs = values["play.frameMs"]
    const tl = prev && prev.values["play.frameMs"] === frameMs ? prev.ctx.tl : buildTimeline(rounds, frameMs)
    return { values, motion, reduced, ctx: { tl, cfg: playerConfig(values, motion, reduced) } }
  }
  let made = make(settings.get(), scrub.get(), reducedMotion())
  let state: PlayerState = player({ tag: "loading" }, { type: "READY" }, made.ctx)
  // play.frameMs moved under the player: the playhead keeps its frame on the new timeline.
  const ctx = (now = clock.now()) => {
    const values = settings.get()
    const motion = scrub.get()
    const reduced = reducedMotion()
    if (values === made.values && motion === made.motion && reduced === made.reduced) return made.ctx
    const prev = made
    made = make(values, motion, reduced, prev)
    if (made.ctx.tl !== prev.ctx.tl) state = retime(state, now, prev.ctx, made.ctx.tl)
    return made.ctx
  }

  let skimmed: Skim = { tag: "off" }
  let snap: PlayerSnapshot = { state, at: positionOf(state, clock.now(), made.ctx) }
  // Only an editor transport control opts in; the probe and other programmatic callers stay silent.
  let playClicks = false
  let shuttleClicks = false
  let snapNow = clock.now()
  const listeners = new Set<() => void>()
  const transports = new Set<(e: TransportEvent) => void>()
  let cancelFrame: (() => void) | null = null
  let stage: MountedStage | null = null
  let overlay: StageInput = { lens: null, pointer: null, view: FIT, touching: false }

  const moving = () => state.tag === "playing" || state.tag === "settling" || state.tag === "shuttling"
  const schedule = () => {
    cancelFrame ??= clock.frame(onFrame)
  }
  const unschedule = () => {
    cancelFrame?.()
    cancelFrame = null
  }
  const wanted = () => moving() || skimmed.tag === "leaving"

  const publish = (now: number) => {
    const c = ctx(now)
    const at = positionOf(state, now, c)
    const shown = skimmed.tag === "off" ? undefined : skimmed
    const clicks = (state.tag === "playing" && playClicks) || (state.tag === "shuttling" && shuttleClicks)
    if (state === snap.state && at === snap.at && shown === snap.skim && clicks === !!snap.frameClicks) return
    snap = { state, at, ...(shown && { skim: shown }), ...(clicks && { frameClicks: true }) }
    snapNow = now
    for (const fn of listeners) fn()
  }

  const commit = (next: PlayerState, now: number) => {
    const prev = state
    state = next
    publish(now)
    for (const e of transportEvents(prev, next, snap.at, made.ctx.tl)) for (const fn of transports) fn(e)
    if (wanted() || stage) schedule()
    else unschedule()
  }

  const skimTo = (e: SkimEvent, now: number) => {
    skimmed = skim(skimmed, e, skimConfig(scrub.get(), reducedMotion()), isRunning(state))
    publish(now)
    if (wanted() || stage) schedule()
  }

  // One frame: the clock ticks, then the stage draws what the tick reached.
  const onFrame = (now: number) => {
    cancelFrame = null
    const c = ctx(now)
    if (moving()) commit(player(state, { type: "TICK", now }, c), now)
    if (skimmed.tag === "leaving") skimTo({ type: "TICK", now }, now)
    stage?.draw(now)
    if (wanted() || stage?.busy()) schedule()
    else unschedule()
  }

  const send: Player["send"] = (input, feedback) => {
    const now = clock.now()
    if (input.type === "PLAY") playClicks = feedback === "frame-clicks"
    if (input.type === "SHUTTLE_START") shuttleClicks = feedback === "frame-clicks"
    if (input.type === "SKIM") return skimTo({ type: "MOVE", at: input.at }, now)
    if (input.type === "SKIM_LEAVE") return skimTo({ type: "LEAVE", now }, now)
    let event = { ...input, now } as PlayerEvent
    // Space while skimming plays from the skimmer. Every input but a pause takes the stage back from a skim.
    if (event.type === "PLAY" && event.at === undefined && skimmed.tag === "on") event = { ...event, at: skimmed.at }
    if (event.type !== "PAUSE" && skimmed.tag !== "off") skimmed = { tag: "off" }
    if (event.type === "TAP") stage?.tapped(event.to)
    const c = ctx(now)
    commit(player(state, event, c), now)
  }

  // A retime while nothing moves still reaches the stage and the readouts. The player lives as long as its page.
  settings.subscribe(() => {
    const before = made.ctx.tl
    const now = clock.now()
    ctx(now)
    if (made.ctx.tl !== before) publish(now)
  })

  const onTransport = (fn: (e: TransportEvent) => void) => {
    transports.add(fn)
    return () => transports.delete(fn)
  }

  const api: Player = {
    freezePicture: () => stage?.freezePicture() ?? null,
    hasStagePicture: () => {
      const shown = stage?.presented().at(-1)
      return !!shown && shown.source !== "thumb"
    },
    mount(canvas) {
      let mounted: MountedStage
      delete canvas.dataset.stageFallback
      try {
        mounted = mountStage(canvas, {
          manifest,
          timeline: () => made.ctx.tl,
          settings,
          motion: () => scrub.get(),
          reducedMotion,
          snapshot: () => snap,
          invalidate: schedule,
        })
      } catch (e) {
        // No WebGL context (Lockdown Mode, a blocked driver): Stage uses its
        // image renderer and DOM lens. Keep the canvas size for gesture/box math.
        canvas.dataset.stageFallback = ""
        console.warn("stage: no WebGL context, using image and lens fallback", e)
        return () => { delete canvas.dataset.stageFallback }
      }
      stage = mounted
      mounted.input(overlay)
      const log: (TransportEvent & { ts: number })[] = []
      // The time of the event itself.
      const unlog = onTransport((e) => log.push({ ...e, ts: snapNow }))
      const probe: EngineProbe = {
        position: () => ({ at: snap.at, now: snapNow, tag: state.tag }),
        timeline: () => made.ctx.tl,
        send,
        presented: mounted.presented,
        transport: () => log,
        metrics: mounted.metrics,
        stage: mounted.stage,
        capture: mounted.capture,
        overlays: mounted.overlays,
        reset() {
          mounted.reset()
          log.length = 0
        },
      }
      window.__hkEngine = probe
      schedule()
      return () => {
        unlog()
        mounted.dispose()
        if (stage === mounted) stage = null
        if (window.__hkEngine === probe) delete window.__hkEngine
      }
    },
    send,
    snapshot: () => snap,
    timeline: () => made.ctx.tl,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    onTransport,
  }
  metricsOf.set(api, () => stage?.metrics() ?? null)
  inputOf.set(api, (patch) => {
    overlay = { ...overlay, ...patch }
    stage?.input(overlay)
  })
  return api
}

// What the app draws over the stage: the loupe's lens, the pointer for the hover cue and the touch zoom. A player from
// elsewhere, like a test's, draws nothing and ignores it.
export function stageInput(p: Player, patch: Partial<StageInput>): void {
  inputOf.get(p)?.(patch)
}

// DEC and DROP for developer mode's Stats panels: decoded megabytes, and the frames missed since the last read.
export function devMetrics(p: Player): () => { decodedMb: number; dropped: number } {
  let seen = 0
  return () => {
    const m = metricsOf.get(p)?.()
    if (!m) return { decodedMb: 0, dropped: 0 }
    const dropped = Math.max(0, m.dropped - seen)
    seen = m.dropped
    return { decodedMb: m.decodedBytes / 2 ** 20, dropped }
  }
}

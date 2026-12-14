import { player, positionOf, type PlayerEvent, type PlayerState } from "@/model/player"
import { buildTimeline } from "@/model/timeline"
import type { ViewManifest } from "@/model/types"
import { settingsStore, type SettingsStore } from "@/settings/store"
import { rafClock, type Clock } from "./clock"
import { playerConfig } from "./config"
import type { Player, PlayerInput, PlayerSnapshot, TransportEvent } from "./player"
import type { EngineMetrics, EngineProbe } from "./probe"
import { mountStage, type MountedStage, type StageInput } from "./stage/stage"
import { transportEvents } from "./transport"

export type PlayerOptions = { clock?: Clock; settings?: SettingsStore }

const metricsOf = new WeakMap<Player, () => EngineMetrics | null>()
const inputOf = new WeakMap<Player, (patch: Partial<StageInput>) => void>()

export function createPlayer(manifest: ViewManifest, { clock = rafClock, settings = settingsStore() }: PlayerOptions = {}): Player {
  const tl = buildTimeline(manifest.transitions)
  let cfg = playerConfig(settings.get())
  const ctx = () => ({ tl, cfg })
  settings.subscribe(() => {
    cfg = playerConfig(settings.get())
  })

  let state: PlayerState = player({ tag: "loading" }, { type: "READY" }, ctx())
  let snap: PlayerSnapshot = { state, at: positionOf(state, clock.now(), ctx()) }
  let snapNow = clock.now()
  const listeners = new Set<() => void>()
  const transports = new Set<(e: TransportEvent) => void>()
  let cancelFrame: (() => void) | null = null
  let stage: MountedStage | null = null
  let overlay: StageInput = { lens: null, pointer: null }

  const moving = () => state.tag === "playing" || state.tag === "settling" || state.tag === "shuttling"
  const schedule = () => {
    cancelFrame ??= clock.frame(onFrame)
  }
  const unschedule = () => {
    cancelFrame?.()
    cancelFrame = null
  }

  const commit = (next: PlayerState, now: number) => {
    const prev = state
    state = next
    const at = positionOf(next, now, ctx())
    if (next !== snap.state || at !== snap.at) {
      snap = { state: next, at }
      snapNow = now
      for (const fn of listeners) fn()
    }
    stage?.sync()
    for (const e of transportEvents(prev, next, at, tl)) for (const fn of transports) fn(e)
    if (moving() || stage) schedule()
    else unschedule()
  }

  // One frame: the clock ticks, then the stage draws what the tick reached.
  const onFrame = (now: number) => {
    cancelFrame = null
    if (moving()) commit(player(state, { type: "TICK", now }, ctx()), now)
    stage?.draw(now)
    if (moving() || stage?.busy()) schedule()
    else unschedule()
  }

  const send = (input: PlayerInput) => {
    const now = clock.now()
    if (input.type === "TAP") stage?.tapped(input.to)
    commit(player(state, { ...input, now } as PlayerEvent, ctx()), now)
  }

  const onTransport = (fn: (e: TransportEvent) => void) => {
    transports.add(fn)
    return () => transports.delete(fn)
  }

  const api: Player = {
    mount(canvas) {
      let mounted: MountedStage
      try {
        mounted = mountStage(canvas, { manifest, tl, settings, snapshot: () => snap, pause: () => send({ type: "PAUSE" }), invalidate: schedule })
      } catch (e) {
        // No WebGL context (Lockdown Mode, a blocked driver): the stage keeps its poster and the rest of the editor runs.
        console.warn("stage: no WebGL context, the stage keeps its poster", e)
        return () => {}
      }
      stage = mounted
      mounted.input(overlay)
      const log: (TransportEvent & { ts: number })[] = []
      // The time of the event itself: stage.sync() runs first and can block on play().
      const unlog = onTransport((e) => log.push({ ...e, ts: snapNow }))
      const probe: EngineProbe = {
        position: () => ({ at: snap.at, now: snapNow, tag: state.tag }),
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
      mounted.sync()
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

// What the app draws over the stage: the loupe's lens and the pointer for the hover cue. A player from elsewhere, like
// a test's, draws nothing and ignores it.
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

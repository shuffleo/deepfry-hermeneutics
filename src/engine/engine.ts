import { player, positionOf, type PlayerEvent, type PlayerState } from "@/model/player"
import { buildTimeline } from "@/model/timeline"
import type { ViewManifest } from "@/model/types"
import { settingsStore, type SettingsStore } from "@/settings/store"
import { rafClock, type Clock } from "./clock"
import { playerConfig } from "./config"
import type { Player, PlayerInput, PlayerSnapshot, TransportEvent } from "./player"
import { transportEvents } from "./transport"

export type PlayerOptions = { clock?: Clock; settings?: SettingsStore }

export function createPlayer(manifest: ViewManifest, { clock = rafClock, settings = settingsStore() }: PlayerOptions = {}): Player {
  const tl = buildTimeline(manifest.transitions)
  let cfg = playerConfig(settings.get())
  const ctx = () => ({ tl, cfg })
  settings.subscribe(() => {
    cfg = playerConfig(settings.get())
  })

  let state: PlayerState = player({ tag: "loading" }, { type: "READY" }, ctx())
  let snap: PlayerSnapshot = { state, at: positionOf(state, clock.now(), ctx()) }
  const listeners = new Set<() => void>()
  const transports = new Set<(e: TransportEvent) => void>()
  let cancelFrame: (() => void) | null = null

  const moving = () => state.tag === "playing" || state.tag === "settling" || state.tag === "shuttling"

  const commit = (next: PlayerState, now: number) => {
    const prev = state
    state = next
    const at = positionOf(next, now, ctx())
    if (next !== snap.state || at !== snap.at) {
      snap = { state: next, at }
      for (const fn of listeners) fn()
    }
    for (const e of transportEvents(prev, next, at, tl)) for (const fn of transports) fn(e)
    if (moving()) cancelFrame ??= clock.frame(onFrame)
    else {
      cancelFrame?.()
      cancelFrame = null
    }
  }

  const onFrame = (now: number) => {
    cancelFrame = null
    commit(player(state, { type: "TICK", now }, ctx()), now)
  }

  return {
    mount: () => () => {},
    send(input: PlayerInput) {
      const now = clock.now()
      commit(player(state, { ...input, now } as PlayerEvent, ctx()), now)
    },
    snapshot: () => snap,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    onTransport(fn) {
      transports.add(fn)
      return () => transports.delete(fn)
    },
  }
}

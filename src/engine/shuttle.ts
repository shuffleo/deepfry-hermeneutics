import { hold, type Dir, type HoldEmit, type HoldEvent, type HoldGesture } from "@/model/hold"
import { unreachable } from "@/model/unreachable"
import type { SettingsStore } from "@/settings/store"
import type { Player } from "./player"

export type Via = "key" | "pointer"

// One press of a step key, an arrow or a page wheel key, through HoldGesture: shorter than hold.ms it steps on
// release, longer it shuttles (or repeats) until release. A second press while one is held is ignored.
export type Hold = {
  press(dir: Dir, via: Via): void
  release(): void
  cancel(): void
  dispose(): void
}

type Now = () => number

const performanceNow: Now = () => performance.now()

function createHold(on: (e: HoldEmit) => void, holdMs: () => number, now: Now): Hold {
  let state: HoldGesture = { tag: "idle" }
  // hold.ms is read once per press, so a change in the pane never splits one.
  let cfg = { holdMs: holdMs() }
  let timer: ReturnType<typeof setTimeout> | undefined

  const run = (event: HoldEvent) => {
    const next = hold(state, event, cfg)
    state = next.state
    for (const e of next.emit) on(e)
  }
  // A timer can fire a little early against the clock, so a tick that finds the press still short waits again.
  const arm = (delay: number) => {
    timer = setTimeout(() => {
      run({ type: "TICK", now: now() })
      if (state.tag === "pressed") arm(cfg.holdMs - (now() - state.since))
    }, Math.max(1, delay))
  }
  const end = (event: HoldEvent) => {
    clearTimeout(timer)
    run(event)
  }

  return {
    press(dir, via) {
      if (state.tag !== "idle") return
      cfg = { holdMs: holdMs() }
      run({ type: "PRESS", dir, via, now: now() })
      arm(cfg.holdMs)
    },
    release: () => end({ type: "RELEASE", now: now() }),
    cancel: () => end({ type: "CANCEL" }),
    dispose: () => end({ type: "CANCEL" }),
  }
}

// A pointer press held until that pointer lifts or the browser takes it back, wherever it has gone by then. Window
// capture listeners see the end first, even when the key under it turned disabled at an end. Returns a function that
// lets go of the listeners early.
export function holdPointer(h: Hold, dir: Dir, e: PointerEvent): () => void {
  const id = e.pointerId
  const lift = (ev: PointerEvent) => {
    if (ev.pointerId !== id) return
    off()
    h.release()
  }
  const lost = (ev: PointerEvent) => {
    if (ev.pointerId !== id) return
    off()
    h.cancel()
  }
  const off = () => {
    removeEventListener("pointerup", lift, true)
    removeEventListener("pointercancel", lost, true)
  }
  addEventListener("pointerup", lift, true)
  addEventListener("pointercancel", lost, true)
  h.press(dir, "pointer")
  return off
}

// The transport's keys and arrows: a step is an instant cut, a hold shuttles per TR3 and lands per TR4.
export function transportHold(player: Player, settings: SettingsStore, now = performanceNow): Hold {
  return createHold(
    (e) => {
      switch (e.type) {
        case "STEP":
          return player.send({ type: "STEP", dir: e.dir })
        case "SHUTTLE_START":
          return player.send({ type: "SHUTTLE_START", dir: e.dir })
        case "SHUTTLE_END":
          return player.send({ type: "SHUTTLE_END" })
        default:
          return unreachable(e)
      }
    },
    () => settings.get()["hold.ms"],
    now,
  )
}

// TL18: the page wheel's keys page once for a press; held for hold.ms they page, then repeat every
// pagewheel.repeatMs until release.
export function pagerHold(step: (dir: Dir) => void, settings: SettingsStore, now = performanceNow): Hold {
  let repeat: ReturnType<typeof setInterval> | undefined
  return createHold(
    (e) => {
      switch (e.type) {
        case "STEP":
          return step(e.dir)
        case "SHUTTLE_START":
          step(e.dir)
          repeat = setInterval(() => step(e.dir), settings.get()["pagewheel.repeatMs"])
          return
        case "SHUTTLE_END":
          return clearInterval(repeat)
        default:
          return unreachable(e)
      }
    },
    () => settings.get()["hold.ms"],
    now,
  )
}

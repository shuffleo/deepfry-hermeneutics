import { unreachable } from "./unreachable.ts"

export type Dir = 1 | -1

export type HoldGesture =
  | { tag: "idle" }
  | { tag: "pressed"; dir: Dir; since: number; via: "key" | "pointer" }
  | { tag: "shuttling"; dir: Dir; via: "key" | "pointer" }

export type HoldEvent =
  | { type: "PRESS"; dir: Dir; via: "key" | "pointer"; now: number }
  | { type: "TICK"; now: number }
  | { type: "RELEASE"; now: number }
  | { type: "CANCEL" }

export type HoldEmit = { type: "STEP"; dir: Dir } | { type: "SHUTTLE_START"; dir: Dir } | { type: "SHUTTLE_END" }

export type HoldConfig = { holdMs: number }

const IDLE: HoldGesture = { tag: "idle" }

export function hold(state: HoldGesture, event: HoldEvent, cfg: HoldConfig): { state: HoldGesture; emit: HoldEmit[] } {
  switch (event.type) {
    case "PRESS":
      if (state.tag !== "idle") return { state, emit: [] }
      return { state: { tag: "pressed", dir: event.dir, since: event.now, via: event.via }, emit: [] }
    case "TICK":
      if (state.tag !== "pressed" || event.now - state.since < cfg.holdMs) return { state, emit: [] }
      return {
        state: { tag: "shuttling", dir: state.dir, via: state.via },
        emit: [{ type: "SHUTTLE_START", dir: state.dir }],
      }
    case "RELEASE":
      if (state.tag === "shuttling") return { state: IDLE, emit: [{ type: "SHUTTLE_END" }] }
      if (state.tag !== "pressed") return { state, emit: [] }
      if (event.now - state.since < cfg.holdMs) return { state: IDLE, emit: [{ type: "STEP", dir: state.dir }] }
      return { state: IDLE, emit: [{ type: "SHUTTLE_START", dir: state.dir }, { type: "SHUTTLE_END" }] }
    case "CANCEL":
      return { state: IDLE, emit: state.tag === "shuttling" ? [{ type: "SHUTTLE_END" }] : [] }
    default:
      return unreachable(event)
  }
}
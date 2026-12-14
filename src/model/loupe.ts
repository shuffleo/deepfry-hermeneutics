import type { Area } from "./types.ts"
import { unreachable } from "./unreachable.ts"

type Shown = { tag: "shown"; area: Area; exp: number; by: "user" | { note: string }; dragging: boolean }

// The one loupe, driven by the user on desktops or by a note anywhere. A note keeps what the user had in `before`.
export type Loupe = { tag: "hidden" } | Shown | (Shown & { by: { note: string }; before: Loupe })

export type LoupeEvent =
  | { type: "TOGGLE" }
  | { type: "SHOW_AT"; x: number; y: number }
  | { type: "HIDE" }
  | { type: "DRAG_START" }
  | { type: "DRAG_MOVE"; x: number; y: number }
  | { type: "DRAG_END" }
  | { type: "NUDGE"; dx: number; dy: number }
  | { type: "RESIZE"; r: number }
  | { type: "ZOOM"; zoom: number }
  | { type: "EXP"; exp: number }
  | { type: "NOTE_SHOW"; note: string; area: Area }
  | { type: "NOTE_CLEAR" }

export type LoupeConfig = { radius: number; radiusMin: number; radiusMax: number; zoom: number; zoomMax: number; exp: number }

const HIDDEN: Loupe = { tag: "hidden" }
const unit = (v: number) => Math.min(1, Math.max(0, v))
const within = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function loupe(s: Loupe, e: LoupeEvent, cfg: LoupeConfig): Loupe {
  switch (e.type) {
    case "TOGGLE":
      return s.tag === "hidden" ? userAt(cfg, 0.5, 0.5) : HIDDEN
    case "SHOW_AT":
      return s.tag === "shown" && s.by === "user" ? at(s, e.x, e.y) : userAt(cfg, e.x, e.y)
    case "HIDE":
      return HIDDEN
    case "DRAG_START":
      return s.tag === "shown" ? { ...s, dragging: true } : s
    case "DRAG_MOVE":
      return s.tag === "shown" && s.dragging ? at(s, e.x, e.y) : s
    case "DRAG_END":
      return s.tag === "shown" ? { ...s, dragging: false } : s
    case "NUDGE":
      return s.tag === "shown" ? at(s, s.area.x + e.dx, s.area.y + e.dy) : s
    case "RESIZE":
      return s.tag === "shown" ? { ...s, area: { ...s.area, r: within(e.r, cfg.radiusMin, cfg.radiusMax) } } : s
    case "ZOOM":
      return s.tag === "shown" ? { ...s, area: { ...s.area, zoom: within(e.zoom, 1, cfg.zoomMax) } } : s
    case "EXP":
      return s.tag === "shown" ? { ...s, exp: within(e.exp, 1, 100) } : s
    case "NOTE_SHOW": {
      const before = s.tag === "shown" && "before" in s ? s.before : s
      return { tag: "shown", area: e.area, exp: cfg.exp, by: { note: e.note }, dragging: false, before }
    }
    case "NOTE_CLEAR":
      return s.tag === "shown" && "before" in s ? s.before : s
    default:
      return unreachable(e)
  }
}

function userAt(cfg: LoupeConfig, x: number, y: number): Loupe {
  return { tag: "shown", area: { x: unit(x), y: unit(y), r: cfg.radius, zoom: cfg.zoom }, exp: cfg.exp, by: "user", dragging: false }
}

function at<S extends Shown>(s: S, x: number, y: number): S {
  return { ...s, area: { ...s.area, x: unit(x), y: unit(y) } }
}

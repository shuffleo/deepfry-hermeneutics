import type { Ease } from "./ease.ts"
import type { Area } from "./types.ts"
import { unreachable } from "./unreachable.ts"

// The Loupe section: a press and release that moves under 4 px is a click, and a click glides the loupe to its spot
// over 160 ms on the kit's --ease-settle.
export const CLICK_SLOP_PX = 4
export const GLIDE_MS = 160
export const EASE_SETTLE: Ease = [0.2, 0.8, 0.2, 1]
// LP9's + and -, [ and ], and the wheel: zoom and distortion step by a factor, the radius by a share of the width.
export const ZOOM_KEY_FACTOR = 1.25
export const RADIUS_KEY_STEP = 0.02
// Wheel pixels per doubling of the zoom or distortion, and per doubling of the radius.
export const WHEEL_PX_PER_DOUBLING = 240

type Shown = { tag: "shown"; area: Area; exp: number; by: "user" | { note: string }; dragging: boolean }
// Where the user's loupe last stood, so the key brings it back there.
type Hidden = { tag: "hidden"; last?: { area: Area; exp: number } }

// The one loupe, driven by the user on desktops or by a note anywhere. A note keeps what the user had in `before`.
export type Loupe = Hidden | Shown | (Shown & { by: { note: string }; before: Loupe })

export type LoupeEvent =
  | { type: "TOGGLE" }
  | { type: "SHOW_AT"; x: number; y: number }
  | { type: "HIDE" }
  | { type: "ESC" }
  | { type: "DRAG_START" }
  | { type: "DRAG_MOVE"; x: number; y: number }
  | { type: "DRAG_END" }
  | { type: "NUDGE"; dx: number; dy: number }
  | { type: "STEP"; dx: -1 | 0 | 1; dy: -1 | 0 | 1; shift: boolean }
  | { type: "RESIZE"; r: number }
  | { type: "ZOOM"; zoom: number }
  | { type: "EXP"; exp: number }
  | { type: "NOTE_SHOW"; note: string; area: Area }
  | { type: "NOTE_CLEAR" }

// keyStep and keyStepShift are shares of the frame width (LP12); aspect is the frame's width over its height.
export type LoupeConfig = {
  radius: number
  radiusMin: number
  radiusMax: number
  zoom: number
  zoomMax: number
  exp: number
  keyStep: number
  keyStepShift: number
  aspect: number
}

const unit = (v: number) => Math.min(1, Math.max(0, v))
const within = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function loupe(s: Loupe, e: LoupeEvent, cfg: LoupeConfig): Loupe {
  switch (e.type) {
    case "TOGGLE":
      return s.tag === "hidden" ? userAt(cfg, s.last?.area.x ?? 0.5, s.last?.area.y ?? 0.5, s.last) : hide(s)
    case "SHOW_AT":
      if (s.tag === "shown" && s.by === "user") return at(s, e.x, e.y)
      return userAt(cfg, e.x, e.y, lastOf(s))
    case "HIDE":
      return hide(s)
    case "ESC":
      return s.tag === "shown" && "before" in s ? s.before : hide(s)
    case "DRAG_START":
      return s.tag === "shown" ? { ...s, dragging: true } : s
    case "DRAG_MOVE":
      return s.tag === "shown" && s.dragging ? at(s, e.x, e.y) : s
    case "DRAG_END":
      return s.tag === "shown" ? { ...s, dragging: false } : s
    case "NUDGE":
      return s.tag === "shown" ? at(s, s.area.x + e.dx, s.area.y + e.dy) : s
    case "STEP": {
      if (s.tag !== "shown") return s
      const step = e.shift ? cfg.keyStepShift : cfg.keyStep
      return at(s, s.area.x + e.dx * step, s.area.y + e.dy * step * cfg.aspect)
    }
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

// The user's loupe as it last stood, whether it shows now, waits under a note's, or is hidden.
function lastOf(s: Loupe): Hidden["last"] {
  if (s.tag === "hidden") return s.last
  if ("before" in s) return lastOf(s.before)
  return s.by === "user" ? { area: s.area, exp: s.exp } : undefined
}

function hide(s: Loupe): Loupe {
  const last = lastOf(s)
  return last ? { tag: "hidden", last } : { tag: "hidden" }
}

function userAt(cfg: LoupeConfig, x: number, y: number, last?: Hidden["last"]): Loupe {
  const area = { x: unit(x), y: unit(y), r: last?.area.r ?? cfg.radius, zoom: last?.area.zoom ?? cfg.zoom }
  return { tag: "shown", area, exp: last?.exp ?? cfg.exp, by: "user", dragging: false }
}

function at<S extends Shown>(s: S, x: number, y: number): S {
  return { ...s, area: { ...s.area, x: unit(x), y: unit(y) } }
}

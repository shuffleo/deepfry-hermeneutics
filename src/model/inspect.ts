import { unreachable } from "./unreachable.ts"

// At most one inspection overlay on the stage.
export type Inspect = { tag: "none" } | { tag: "note"; id: string } | { tag: "stat"; label: string }

export type InspectEvent =
  | { type: "NOTE"; id: string }
  | { type: "STAT"; label: string }
  | { type: "PLAY" }
  | { type: "ESC" }
  | { type: "STEP" }
  | { type: "LEFT_NOTE"; id: string }

const NONE: Inspect = { tag: "none" }

export function inspect(s: Inspect, e: InspectEvent): Inspect {
  switch (e.type) {
    case "NOTE":
      return s.tag === "note" && s.id === e.id ? NONE : { tag: "note", id: e.id }
    case "STAT":
      return s.tag === "stat" && s.label === e.label ? NONE : { tag: "stat", label: e.label }
    case "PLAY":
    case "ESC":
      return s.tag === "none" ? s : NONE
    case "STEP":
      return s
    case "LEFT_NOTE":
      return s.tag === "note" && s.id === e.id ? NONE : s
    default:
      return unreachable(e)
  }
}

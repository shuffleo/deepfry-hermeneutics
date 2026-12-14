import type { gsap as Gsap } from "gsap"
import type { OutroVariant } from "@/model/phase"
import type { Settings } from "@/settings/registry"
import { stackGrid } from "./stackGrid"

export type Rect = { x: number; y: number; width: number; height: number }
// A centre and a size in CSS px, a tilt in degrees and a stacking order, higher on top.
export type Box = { x: number; y: number; w: number; h: number; rot: number; z: number }
export type Plane = Box & { opacity: number; blur: number; radius: number }
export type Landing = { round: number; key: number | "stage"; rect: Rect; behind: boolean }
export type Moment = "gather" | "grid" | "cluster" | "rest" | "deal" | "landed"

export type Outro = {
  gsap: typeof Gsap
  settings: Settings
  view: { width: number; height: number }
  // The images' width over height.
  aspect: number
  // Plane i flies to landing i: frame 01's copy for the stage first, then frames 01 to 50. Each starts over its image in
  // the chat, or just above the viewport when the chat has scrolled it away. The landings and their corner radii are
  // read from the editor as the deal starts, so they follow any layout change while the cluster waited.
  planes: Plane[]
  landings: Landing[]
  radii: number[]
  // A scale about (x, y) over every plane, which the cluster breathes on while it waits for the tap.
  group: { x: number; y: number; scale: number }
  // The intro's surface and parts, which fade as the images gather.
  chrome: Element[]
  editor: HTMLElement
  moment(m: Moment): void
  landed(plane: number): void
}

// `gather` runs from the chat to the variant's resting state. A variant without `deal` lands at the end of it, with no
// tap; one with `deal` rests until the tap, then deals.
export type Variant = { gather(o: Outro): GSAPTimeline; deal: ((o: Outro) => GSAPTimeline) | null }

// The index into the frames that plane i shows: frame 01 twice, for the stage and for its tile, then one plane each.
export const frameOf = (plane: number) => Math.max(plane - 1, 0)

// OT3: frame 01 lands on the stage, and each frame on its tile. A frame without a tile in the editor, as with the page
// wheel, lands stacked behind frame 01 on the stage.
export function landings(frames: number, stage: Rect, tiles: ReadonlyMap<number, Rect>): Landing[] {
  const out: Landing[] = [{ round: 1, key: "stage", rect: stage, behind: false }]
  for (let round = 1; round <= frames; round++) {
    const tile = tiles.get(round)
    out.push({ round, key: round, rect: tile ?? stage, behind: !tile })
  }
  return out
}

// Until pr-14 builds them, the other variants hand over as one crossfade from the chat to the editor.
const crossfade: Variant = {
  gather(o) {
    const ms = o.settings["a11y.reducedFadeMs"] / 1000
    const tl = o.gsap.timeline({ onStart: () => o.moment("gather") })
    tl.to(o.chrome, { opacity: 0, duration: ms, ease: "none" }, 0)
    tl.to(o.planes, { opacity: 0, duration: ms, ease: "none" }, 0)
    tl.to(o.editor, { opacity: 1, duration: ms, ease: "none" }, 0)
    return tl
  },
  deal: null,
}

export const VARIANTS: Record<OutroVariant, Variant> = {
  "stack-grid": stackGrid,
  "magnify-trail": crossfade,
  spiral: crossfade,
  depth: crossfade,
  "contact-sheet": crossfade,
  mahjong: crossfade,
  "crt-off": crossfade,
}

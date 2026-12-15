import type { gsap } from "gsap"
import type { Settings } from "@/settings/registry"
import { spreadDelays, type Moment } from "./gather"
import type { Camera, Group, Plane } from "./layer"

export type Pan = {
  gsap: typeof gsap
  settings: Settings
  planes: Plane[]
  // The planes in the order they leave: frame 01's plane leads, and its neighbours in the grid go first after it.
  order: readonly number[]
  group: Group
  camera: Camera
  // How far the camera comes down: one viewport.
  height: number
  target: { x: number; y: number; w: number; h: number; radius: number }
  // Moves the DOM scenes to where the camera puts them.
  move(cam: number): void
  moment(m: Moment): void
}

// Each plane left behind shrinks to this share of its size as it sinks away.
const SINK = 0.82

// OT3: the camera comes down a viewport as one move, carrying the DOM with it. Frame 01's plane flies on the same ease
// to the stage image, so on screen it travels straight from its place in the grid to the stage while the analyzer rises
// under it. The rest of the grid stays behind in the Gemini scene and sinks and fades, frame 01's neighbours first.
export function pan(o: Pan): GSAPTimeline {
  const d = o.settings["outro.panMs"] / 1000
  const ease = o.settings["outro.panEase"]
  const [lead, ...rest] = o.order.map((i) => o.planes[i]!)
  const tl = o.gsap.timeline({ onStart: () => o.moment("pan") })
  tl.to(o.group, { scale: 1, duration: d * 0.25, ease: "power1.out" }, 0)
  tl.to(o.camera, { y: o.height, duration: d, ease, onUpdate: () => o.move(o.camera.y) }, 0)
  if (lead) {
    lead.z = o.planes.length + 1
    const t = o.target
    tl.to(lead, { x: t.x, y: t.y, w: t.w, h: t.h, rot: 0, radius: t.radius, blur: 0, duration: d, ease }, 0)
  }
  const delays = spreadDelays(rest.length, { spread: d * 300, spreadEase: o.settings["outro.spreadEase"] })
  rest.forEach((plane, k) => {
    tl.to(plane, { w: plane.w * SINK, h: plane.h * SINK, opacity: 0, duration: d * 0.5, ease: "power2.in" }, delays[k]! / 1000)
  })
  return tl
}

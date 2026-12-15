import type { gsap } from "gsap"
import type { Settings } from "@/settings/registry"
import { spreadDelays, type Moment } from "./gather"
import type { Camera, Group, Plane } from "./layer"

export type Pan = {
  gsap: typeof gsap
  settings: Settings
  planes: Plane[]
  // The frames leave top to bottom, with frame 01 leading.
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

// The cards deal into the stage as one trail. The lead stays solid over the display until the editor takes over.
export function pan(o: Pan): GSAPTimeline {
  const flight = o.settings["outro.panMs"] / 1000
  const spread = o.order.length > 1 ? o.settings["outro.spread"] / 1000 : 0
  const d = flight + spread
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
  const delays = spreadDelays(o.order.length, { spread, spreadEase: o.settings["outro.spreadEase"] })
  rest.forEach((plane, k) => {
    const at = delays[k + 1]!
    const t = o.target
    tl.to(plane, { x: t.x, y: t.y, w: t.w, h: t.h, rot: 0, radius: t.radius, duration: flight, ease: "power3.inOut" }, at)
    tl.to(plane, { opacity: 0, duration: flight * 0.45, ease: "power1.in" }, at + flight * 0.55)
  })
  return tl
}

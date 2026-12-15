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
  const t = o.target
  const [lead, ...rest] = o.order.map((i) => o.planes[i]!)
  const tail = rest.map((plane) => ({
    plane,
    start: { ...plane },
    travel: { fraction: 0 },
    lift: Math.max(0, Math.min(plane.y - plane.h / 2, t.y - o.height - t.h / 2, o.height * 0.13)),
  }))
  const tl = o.gsap.timeline({
    onStart: () => o.moment("pan"),
    onUpdate: () => {
      for (const { plane, start, travel, lift } of tail) {
        const k = travel.fraction
        // Delay the cards in screen space, so the camera cannot pull the waiting end of the trail out of view.
        const arc = Math.sin(k * Math.PI)
        const size = k * k
        plane.x = start.x + (t.x - start.x) * k
        plane.y = start.y + (t.y - o.height - start.y) * k - lift * arc + o.camera.y
        plane.w = start.w + (t.w - start.w) * size
        plane.h = start.h + (t.h - start.h) * size
        plane.rot = start.rot * (1 - k)
        plane.radius = start.radius + (t.radius - start.radius) * size
      }
    },
  })
  tl.to(o.group, { scale: 1, duration: d * 0.25, ease: "power1.out" }, 0)
  tl.to(o.camera, { y: o.height, duration: d, ease, onUpdate: () => o.move(o.camera.y) }, 0)
  if (lead) {
    lead.z = o.planes.length + 1
    tl.to(lead, { x: t.x, y: t.y, w: t.w, h: t.h, rot: 0, radius: t.radius, blur: 0, duration: d, ease }, 0)
  }
  const delays = spreadDelays(o.order.length, { spread, spreadEase: o.settings["outro.spreadEase"] })
  tail.forEach(({ plane, travel }, k) => {
    const at = delays[k + 1]!
    tl.to(travel, { fraction: 1, duration: flight, ease: "power3.inOut" }, at)
    // Overlapping translucent cards can still read as opaque. Ease them out early and leave frame 01 alone at the swap.
    tl.to(plane, { opacity: 0, duration: flight * 0.4, ease: "power2.out" }, at + flight * 0.42)
  })
  return tl
}

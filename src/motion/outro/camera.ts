import type { gsap } from "gsap"
import type { Settings } from "@/settings/registry"
import type { Camera, Point, Rect } from "./layer"

// The camera's helpers that need no GSAP of their own, so the intro can run the short pan before the outro's code has
// loaded.

// Where the camera puts each scene, as a translateY in px: the Gemini scene above, the analyzer one viewport below it,
// and the canvas held still over the viewport while the scene it sits in moves.
export function scenes(cam: number, height: number) {
  return { intro: -cam, editor: height - cam, canvas: cam }
}

// Frame 01's place in the planes' layout for the end of the pan: the stage image's rectangle, read in viewport px with
// the analyzer at rest, one viewport below the scene the planes started in. `origin` is that layout's top left.
export function landingOf(stage: Rect, origin: Point, height: number) {
  return { x: stage.x - origin.x + stage.width / 2, y: stage.y - origin.y + stage.height / 2 + height, w: stage.width, h: stage.height }
}

// OT5 mid-pan: the pan already under way finishes within the short pan's time, never slower than it was going.
export function hurry(tl: GSAPTimeline, settings: Settings): void {
  const left = tl.duration() - tl.time()
  tl.timeScale(Math.max(1, left / (settings["outro.skipPanMs"] / 1000)))
}

// OT5 from anywhere else: the camera comes down a viewport in the short pan's time, the whole Gemini scene moving
// up as one, planes and all.
export function shortPan(o: { gsap: typeof gsap; settings: Settings; camera: Camera; height: number; move(cam: number): void }): GSAPTween {
  return o.gsap.to(o.camera, {
    y: o.height,
    duration: o.settings["outro.skipPanMs"] / 1000,
    ease: o.settings["outro.panEase"],
    onUpdate: () => o.move(o.camera.y),
  })
}

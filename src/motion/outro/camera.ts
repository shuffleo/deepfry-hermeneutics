import type { Point, Rect } from "./layer"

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

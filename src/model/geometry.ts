export type Point = { x: number; y: number }
export type Rect = { x: number; y: number; w: number; h: number }
// Touch zoom. scale 1 is fit; x, y is how far the centre of the view sits from the centre of the frame, in frame units.
export type View2D = { scale: number; x: number; y: number }

export const FIT: View2D = { scale: 1, x: 0, y: 0 }

export function frameToStage(p: Point, frame: Rect, view: View2D): Point {
  return {
    x: frame.x + frame.w * (0.5 + (p.x - 0.5 - view.x) * view.scale),
    y: frame.y + frame.h * (0.5 + (p.y - 0.5 - view.y) * view.scale),
  }
}

export function stageToFrame(p: Point, frame: Rect, view: View2D): Point {
  return {
    x: 0.5 + view.x + ((p.x - frame.x) / frame.w - 0.5) / view.scale,
    y: 0.5 + view.y + ((p.y - frame.y) / frame.h - 0.5) / view.scale,
  }
}

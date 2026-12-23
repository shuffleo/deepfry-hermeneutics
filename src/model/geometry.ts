export type Point = { x: number; y: number }
export type Rect = { x: number; y: number; w: number; h: number }
// Touch zoom is measured in covered screen units. Source annotations retain
// their original normalized image coordinates.
export type View2D = { scale: number; x: number; y: number }

export const FIT: View2D = { scale: 1, x: 0, y: 0 }
export const STAGE_ASPECT = { w: 3, h: 4 } as const
export const NO_CROP: Point = { x: 1, y: 1 }

// The physical display is independent of the source. Cover scales both axes
// uniformly in pixels, then crops the excess equally at opposite edges.
export function stageCover(source: { V_AspectW: number; V_AspectH: number }): Point {
  const ratio = (source.V_AspectW / source.V_AspectH) / (STAGE_ASPECT.w / STAGE_ASPECT.h)
  return { x: Math.max(1, ratio), y: Math.max(1, 1 / ratio) }
}

export function frameToStage(p: Point, frame: Rect, view: View2D, cover = NO_CROP): Point {
  return {
    x: frame.x + frame.w * (0.5 + ((p.x - 0.5) * cover.x - view.x) * view.scale),
    y: frame.y + frame.h * (0.5 + ((p.y - 0.5) * cover.y - view.y) * view.scale),
  }
}

export function stageToFrame(p: Point, frame: Rect, view: View2D, cover = NO_CROP): Point {
  return {
    x: 0.5 + (view.x + ((p.x - frame.x) / frame.w - 0.5) / view.scale) / cover.x,
    y: 0.5 + (view.y + ((p.y - frame.y) / frame.h - 0.5) / view.scale) / cover.y,
  }
}

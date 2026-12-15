export type StageTier = "mid" | "full"

// MD6: the mid tier up to this many device pixels across the stage, full above.
const MID_MAX_DEVICE_PX = 1008

export function stageTier(cssWidth: number, dpr: number): StageTier {
  return cssWidth * dpr <= MID_MAX_DEVICE_PX ? "mid" : "full"
}

// Once the stage is up, it moves to full as it grows past the mid tier's width, and keeps full as it shrinks, as when
// the phone sheet rises: the full stills it holds show sharper than mid, and swapping would drop them and decode mid
// ones while the stage glides.
export function tierAfterResize(current: StageTier, cssWidth: number, dpr: number): StageTier {
  return current === "full" ? "full" : stageTier(cssWidth, dpr)
}

type Size = { width: number; height: number }

// The stage in device pixels, capped at the source frame's width so a 3x phone never allocates more than it shows.
export function backingSize(css: Size, dpr: number, sourceWidth: number): Size {
  const width = Math.max(1, Math.min(Math.round(css.width * dpr), sourceWidth))
  return { width, height: Math.max(1, Math.round((width * css.height) / css.width)) }
}

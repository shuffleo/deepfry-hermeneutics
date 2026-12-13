import { Tiles } from "./Tiles"

// TL1, TL4: on a coarse pointer a native scroller of tiles in the view's ratio, padded so the first and last frame
// can reach the playhead fixed at its center. Hidden from assistive tech: the visually hidden Slider takes input.
export function Reel() {
  return (
    <div data-part="reel" aria-hidden>
      <div data-part="reel-scroller">
        <Tiles />
      </div>
      <div data-part="reel-playhead" />
    </div>
  )
}

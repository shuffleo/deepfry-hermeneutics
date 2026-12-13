import { useCallback, type CSSProperties } from "react"
import { Slider, SliderControl, SliderThumb, SliderTrack } from "@ui-sdk/react/slider"
import { anchorOfAxis, axisOf } from "@/model/anchor"
import { anchorAt, frameText, msOf } from "@/model/timeline"
import { unreachable } from "@/model/unreachable"
import type { Settings } from "@/settings/registry"
import { useSettings } from "@/settings/store"
import { useEditor, usePlayhead } from "../context"
import type { LayoutClass } from "../useLayoutClass"
import { Reel } from "./Reel"
import { Strip } from "./Strip"

// One frame is 1000 on the Slider, so the value is the frame axis in thousandths.
const FRAME = 1000

// One Slider is the timeline's control in both modes: the strip is its track, and the reel sits beside it while
// the Slider stays visually hidden for keys and screen readers. Static until scrubbing lands: read-only.
export function Timeline() {
  const { manifest, timeline, arrangement } = useEditor()
  const s = useSettings()
  const { at } = usePlayhead()
  const format = useCallback((v: number) => frameText(timeline, msOf(timeline, anchorOfAxis(v / FRAME))), [timeline])
  const mode = arrangement.timeline
  const sizes = {
    "--tiles": manifest.view.V_Rounds,
    "--strip-h": `${s["strip.h"]}px`,
    "--tile-h": `${reelTileH(arrangement.layout, s)}px`,
  } as CSSProperties

  return (
    <div data-region="timeline" data-part="timeline" data-mode={mode} style={sizes}>
      <Slider
        data-part="timeline-slider"
        value={Math.round(axisOf(anchorAt(timeline, at)) * FRAME)}
        min={0}
        max={(manifest.view.V_Rounds - 1) * FRAME}
        step={FRAME}
        largeStep={10}
        format={format}
        readOnly
      >
        <SliderControl data-part="strip">
          {mode === "strip" && <Strip />}
          <SliderTrack data-part="strip-track">
            <SliderThumb data-part="playhead" aria-label="Timeline" />
          </SliderTrack>
        </SliderControl>
      </Slider>
      {mode === "reel" && <Reel />}
    </div>
  )
}

// TL4: tablet tiles when a wider layout forces the reel.
function reelTileH(layout: LayoutClass, s: Settings): number {
  switch (layout) {
    case "phone":
      return s["reel.tileH.phone"]
    case "short":
      return s["reel.tileH.short"]
    case "tablet":
    case "desktop":
      return s["reel.tileH.tablet"]
    default:
      return unreachable(layout)
  }
}

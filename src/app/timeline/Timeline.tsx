import { useCallback, useEffect, useMemo, type CSSProperties } from "react"
import { Slider, SliderControl, SliderThumb, SliderTrack } from "@ui-sdk/react/slider"
import { createScrub, destination, keyTarget, type Scrub } from "@/engine/scrub"
import { anchorOfAxis, axisOf } from "@/model/anchor"
import { anchorAt, frameText, msOf } from "@/model/timeline"
import { round } from "@/model/types"
import { unreachable } from "@/model/unreachable"
import type { Settings } from "@/settings/registry"
import { settingsStore, useSettings } from "@/settings/store"
import { useEditor, usePlayhead } from "../context"
import type { LayoutClass } from "../useLayoutClass"
import { PageWheel } from "./PageWheel"
import { Reel } from "./Reel"
import { Skimmer } from "./Skimmer"
import { Strip } from "./Strip"
import "./scrub.css"

// One frame is 1000 on the Slider, so the value is the frame axis in thousandths.
const FRAME = 1000

// One Slider is the timeline's control in every mode: the strip is its track, and the reel or the page wheel sits
// beside it while the Slider stays visually hidden for keys and screen readers. The Slider only shows the playhead: every change
// it would make is canceled and sent to the player instead, which settles and reports the value back.
export function Timeline() {
  const { manifest, timeline, arrangement, player } = useEditor()
  const s = useSettings()
  const snapshot = usePlayhead()
  const scrub = useScrub()
  const format = useCallback((v: number) => frameText(timeline, msOf(timeline, anchorOfAxis(v / FRAME))), [timeline])
  const mode = arrangement.timeline
  const frames = manifest.view.V_Rounds
  const sizes = {
    "--tiles": frames,
    "--strip-h": `${s["strip.h"]}px`,
    "--tile-h": `${reelTileH(arrangement.layout, s)}px`,
  } as CSSProperties

  return (
    <div data-region="timeline" data-part="timeline" data-mode={mode} style={sizes}>
      <Slider
        data-part="timeline-slider"
        value={Math.round(axisOf(anchorAt(timeline, snapshot.at)) * FRAME)}
        min={0}
        max={(frames - 1) * FRAME}
        step={FRAME}
        largeStep={10 * FRAME}
        format={format}
        onValueChange={(value, details) => {
          details.cancel()
          const reason = details.reason
          switch (reason) {
            case "step-key": {
              const key = details.event as KeyboardEvent
              const to = keyTarget(key.key, key.shiftKey, destination(timeline, player.snapshot()), frames)
              if (to) scrub.tap(to)
              return
            }
            case "accessibility-adjust":
              scrub.tap(round(Math.round((value as number) / FRAME) + 1))
              return
            // The strip's own pointer handling scrubs; a reset, restore or controller call never moves the playhead.
            case "track-press":
            case "drag":
            case "reset":
            case "restore":
            case "imperative":
              return
            default:
              return unreachable(reason)
          }
        }}
      >
        <SliderControl data-part="strip">
          {mode === "strip" && <Strip scrub={scrub} />}
          <SliderTrack data-part="strip-track">
            {mode === "strip" && <Skimmer />}
            <SliderThumb data-part="playhead" aria-label="Timeline" />
          </SliderTrack>
        </SliderControl>
      </Slider>
      {mode === "reel" && <Reel scrub={scrub} />}
      {mode === "pagewheel" && <PageWheel />}
    </div>
  )
}

function useScrub(): Scrub {
  const { player, timeline } = useEditor()
  const scrub = useMemo(() => createScrub(player, timeline, settingsStore()), [player, timeline])
  useEffect(() => scrub.dispose, [scrub])
  return scrub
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

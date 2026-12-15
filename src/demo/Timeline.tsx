import { useCallback, useEffect, useMemo, type CSSProperties } from "react"
import { Slider, SliderControl, SliderThumb, SliderTrack } from "@ui-sdk/react/slider"
import { useEditor, usePlayhead } from "@/app/context"
import type { Arrangement } from "@/app/arrangement"
import { anchorOfAxis, axisOf } from "@/model/anchor"
import { anchorAt, frameText, msOf } from "@/model/timeline"
import { round } from "@/model/types"
import { unreachable } from "@/model/unreachable"
import { Reel } from "./Reel"
import { createScrub, destination, keyTarget, type Scrub } from "./scrub"
import type { DemoSettings } from "./settings"
import { Skimmer } from "./Skimmer"
import { demoStore, useDemoSettings } from "./store"
import { Strip } from "./Strip"
import "./scrub.css"
import "./timeline.css"

export type DemoMode = "strip" | "reel"

// One frame is 1000 on the Slider, so the value is the frame axis in thousandths.
const FRAME = 1000

// TL7: one Slider is the demo timeline's control. The strip is its track; beside the reel the Slider stays visually
// hidden for keys and screen readers. The Slider only shows the playhead: every change it would make is canceled and
// sent to the player instead, which settles and reports the value back.
export function Timeline({ mode }: { mode: DemoMode }) {
  const { manifest, timeline, arrangement, player } = useEditor()
  const s = useDemoSettings()
  const snapshot = usePlayhead()
  const scrub = useScrub()
  const format = useCallback((v: number) => frameText(timeline, msOf(timeline, anchorOfAxis(v / FRAME))), [timeline])
  const frames = manifest.view.V_Rounds
  const sizes = {
    "--tiles": frames,
    "--strip-h": `${s["strip.h"]}px`,
    "--tile-h": `${reelTileH(arrangement, s)}px`,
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
    </div>
  )
}

function useScrub(): Scrub {
  const { player } = useEditor()
  const scrub = useMemo(() => createScrub(player, demoStore()), [player])
  useEffect(() => scrub.dispose, [scrub])
  return scrub
}

// Tablet tiles on the wider layouts.
// A phone held upright, a phone on its side, and everything larger.
function reelTileH({ device, layout }: Arrangement, s: Readonly<DemoSettings>): number {
  switch (device) {
    case "phone":
      return layout === "sheet" ? s["reel.tileH.phone"] : s["reel.tileH.short"]
    case "tablet":
    case "desktop":
      return s["reel.tileH.tablet"]
    default:
      return unreachable(device)
  }
}

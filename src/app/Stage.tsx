import { useEffect, useRef } from "react"
import { Display } from "@/kit/ui/display"
import { anchorAt } from "@/model/timeline"
import { useEditor, usePlayhead } from "./context"
import { inSlot } from "./parts"
import { OVERLAYS } from "./stage/overlays"

// The stage is the kit's Display at the view's ratio: a figure whose visually hidden caption names the round (AX2).
export function Stage() {
  const { manifest, timeline, player } = useEditor()
  const { at } = usePlayhead()
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => player.mount(canvas.current!), [player])

  const { V_AspectW, V_AspectH, V_Rounds } = manifest.view
  const round = anchorAt(timeline, at).round
  const alt = manifest.frames[round - 1]?.F_Alt
  const caption = `Round ${round} of ${V_Rounds}.${alt ? ` ${alt}` : ""}`
  const imageOverlays = inSlot(OVERLAYS, "image")
  const stageOverlays = inSlot(OVERLAYS, "stage")

  return (
    <div data-region="stage">
      <Display aspect={`${V_AspectW} / ${V_AspectH}`} label={caption}>
        <canvas ref={canvas} />
        {imageOverlays.length > 0 && (
          <div data-layer="image">
            {imageOverlays.map(({ order, Component }) => (
              <Component key={order} />
            ))}
          </div>
        )}
      </Display>
      {stageOverlays.length > 0 && (
        <div data-layer="stage">
          {stageOverlays.map(({ order, Component }) => (
            <Component key={order} />
          ))}
        </div>
      )}
    </div>
  )
}

import { useEffect, useRef, useSyncExternalStore } from "react"
import type { Player } from "@/engine/player"
import { Display } from "@/kit/ui/display"
import { anchorAt, rounds, type Timeline } from "@/model/timeline"
import { useEditor } from "./context"
import { inSlot } from "./parts"
import { OVERLAYS } from "./stage/overlays"

// AX2: the round under the playhead, updated only once it settles, so a screen reader is not read every frame.
function useSettledRound(player: Player, timeline: Timeline) {
  const settled = useRef(1)
  const read = () => {
    const { state, at } = player.snapshot()
    if (state.tag === "paused") settled.current = anchorAt(timeline, at).round
    else if (state.tag === "ended") settled.current = rounds(timeline)
    return settled.current
  }
  return useSyncExternalStore(player.subscribe, read, read)
}

// The stage is the kit's Display at the view's ratio: a figure whose visually hidden caption names the round (AX2).
export function Stage() {
  const { manifest, timeline, player } = useEditor()
  const round = useSettledRound(player, timeline)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => player.mount(canvas.current!), [player])

  const { V_AspectW, V_AspectH, V_Rounds } = manifest.view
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

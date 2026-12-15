import { useEffect } from "react"
import { useInspector } from "@/app/analyzer/inspect"
import { useLoupeController, useLoupeState } from "@/app/loupe"
import { captureArea } from "@/model/annotate"
import type { Area } from "@/model/types"
import { useSetting } from "@/settings/store"

type Props = { area: Area | undefined; onDone: (area: Area) => void; onClear: () => void; onEnd: () => void }

// DV7: "Mark area" arms the stage. The next click places the user's loupe, or a finding's area comes back as one to
// drag; the loupe's own keys and wheel size and zoom it (LP9), and its drag locks the rest of the app (LP13). Done
// keeps where it stands, in frame units.
export function AreaPicker({ area, onDone, onClear, onEnd }: Props) {
  const controller = useLoupeController()
  const inspector = useInspector()
  const zoomMax = useSetting("loupe.zoomMax")
  const placed = useLoupeState(controller, (s) => s.tag === "shown" && s.by === "user")

  useEffect(() => {
    if (area) {
      inspector.escape()
      controller.send({ type: "SHOW_AT", x: area.x, y: area.y })
      controller.send({ type: "RESIZE", r: area.r })
      controller.send({ type: "ZOOM", zoom: area.zoom })
    }
    return () => {
      const s = controller.state()
      if (s.tag === "shown" && s.by === "user") controller.send({ type: "HIDE" })
    }
    // Arms once per press of Mark area, so a save landing mid-drag never moves the loupe under Leo's pointer.
  }, [])

  const done = () => {
    const s = controller.state()
    if (s.tag !== "shown" || s.by !== "user") return
    const picked = captureArea(s.area, { zoomMax })
    controller.send({ type: "HIDE" })
    onDone(picked)
  }

  return (
    <div data-part="area-picker">
      <p>{placed
          ? "Drag the loupe into place, or focus it and use the arrow keys. [ and ] size it, + and − zoom it, and so does the wheel."
          : "Click the picture where the area is, or press L."}</p>
      <div data-part="area-actions">
        <button type="button" data-part="area-action" disabled={!placed} onClick={done}>
          Done
        </button>
        {area && (
          <button type="button" data-part="area-action" onClick={onClear}>
            Clear area
          </button>
        )}
        <button type="button" data-part="area-action" onClick={onEnd}>
          Stop marking
        </button>
      </div>
    </div>
  )
}

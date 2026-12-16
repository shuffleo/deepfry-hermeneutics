import { useEffect } from "react"
import { useEditor } from "../context"
import { pressLoupeKey, useLoupeController } from "../loupe"
import { stageViewOf } from "../StageGestures"
import type { Overlay } from "./overlays"

const CENTRED = 1e-9

// ZM10: on phones and tablets the LOUPE toggle's loupe stands fixed at the centre of the image on screen, wherever the
// zoom has taken the media, with the desktop loupe's look. It does not drag. A tap on it, or a pinch, dismisses it and
// the toggle turns off; a pinch dismisses a finding's loupe too. Renders nothing: the Loupe overlay draws the magnifier.
function TouchLoupe() {
  const { player, arrangement } = useEditor()
  const controller = useLoupeController()
  const coarse = arrangement.pointer === "coarse"

  useEffect(() => {
    if (!coarse) return
    const stage = stageViewOf(player)
    const centre = () => {
      const s = controller.state()
      if (s.tag !== "shown" || s.by !== "user") return
      const view = stage.view()
      const dx = 0.5 + view.x - s.area.x
      const dy = 0.5 + view.y - s.area.y
      if (Math.abs(dx) > CENTRED || Math.abs(dy) > CENTRED) controller.send({ type: "NUDGE", dx, dy })
    }
    centre()
    const offs = [
      controller.subscribe(centre),
      stage.subscribe(centre),
      stage.onPinch(() => {
        if (controller.state().tag === "shown") controller.send({ type: "HIDE" })
      }),
      stage.onTap(({ target }) => {
        if (controller.state().tag !== "shown" || !(target instanceof Element) || !target.closest('[data-part="loupe"]')) return false
        pressLoupeKey(controller)
        controller.send({ type: "HIDE" })
        return true
      }),
    ]
    return () => {
      for (const off of offs) off()
    }
  }, [player, controller, coarse])

  return null
}

export const part: Overlay = { slot: "image", order: 50, Component: TouchLoupe }

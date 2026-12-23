import { useLayoutEffect, useRef } from "react"
import gsap from "gsap"
import { useSetting } from "@/settings/store"
import "@/styles/loupe.css"
import { useEditor } from "../context"
import { REDUCED_MOTION, useLoupeController, type LoupeController } from "../loupe"
import { useMedia } from "../useMedia"
import type { Overlay } from "./overlays"

// DL6: a "+" beside the pointer that trails it by `lagMs`, saying a click shows the loupe. Hidden while the loupe shows
// and from screen readers, and it never takes the pointer.
function Plus({ controller, offsetPx, lagMs }: { controller: LoupeController; offsetPx: number; lagMs: number }) {
  const el = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const node = el.current!
    const layer = node.parentElement!
    const region = node.closest<HTMLElement>('[data-region="stage"]') ?? layer
    const follow = (prop: "x" | "y") => gsap.quickTo(node, prop, { duration: lagMs / 1000, ease: "power3" })
    const glide = lagMs > 0 ? { x: follow("x"), y: follow("y") } : null
    let inside = false
    const show = () => {
      const clear = controller.state().tag === "hidden" && controller.presented() === null
      node.style.visibility = inside && clear ? "visible" : "hidden"
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return
      const box = layer.getBoundingClientRect()
      const x = e.clientX - box.left + offsetPx
      const y = e.clientY - box.top
      // It starts at the pointer on entry rather than gliding in from where it was last seen.
      if (glide && inside) {
        glide.x(x)
        glide.y(y)
      } else {
        gsap.killTweensOf(node)
        gsap.set(node, { x, y })
      }
      inside = true
      show()
    }
    const onLeave = () => {
      inside = false
      show()
    }
    show()
    region.addEventListener("pointermove", onMove)
    region.addEventListener("pointerleave", onLeave)
    const offState = controller.subscribe(show)
    const offFrame = controller.onFrame(show)
    return () => {
      region.removeEventListener("pointermove", onMove)
      region.removeEventListener("pointerleave", onLeave)
      offState()
      offFrame()
      gsap.killTweensOf(node)
    }
  }, [controller, offsetPx, lagMs])

  return (
    <div ref={el} data-part="plus-label" aria-hidden="true">
      +
    </div>
  )
}

function PlusLabel() {
  const { arrangement } = useEditor()
  const controller = useLoupeController()
  const on = useSetting("delight.plusCursor")
  const offsetPx = useSetting("delight.plusOffsetPx")
  const lagMs = useSetting("delight.plusLagMs")
  // Under reduced motion it moves with the pointer, without easing.
  const reduced = useMedia(REDUCED_MOTION)
  if (!on || arrangement.pointer !== "fine" || arrangement.layout === "sheet") return null
  return <Plus controller={controller} offsetPx={offsetPx} lagMs={reduced ? 0 : lagMs} />
}

export const part: Overlay = { slot: "stage", order: 60, Component: PlusLabel }

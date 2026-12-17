import type { Ref } from "react"
import { Button } from "@/kit/ui/button"
import { Hardware } from "@/kit/ui/hardware"
import type { Rect } from "@/motion/outro/layer"

export default function ShowAnalysis({ bounds, button, onOpen, onHover }: {
  bounds: Rect
  button: Ref<HTMLButtonElement>
  onOpen: () => void
  onHover: (hovered: boolean) => void
}) {
  return (
    <div
      className="absolute z-[2] grid grid-rows-[1fr_48px] justify-items-center"
      style={{ left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height }}
    >
      <button
        type="button"
        data-part="outro-tap"
        aria-label="Open analyzer from the image pile"
        tabIndex={-1}
        className="focus-visible:outline-ring w-full cursor-pointer rounded-3xl border-0 bg-transparent focus-visible:outline-2"
        onClick={onOpen}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") onHover(true) }}
        onPointerLeave={() => onHover(false)}
      />
      <Hardware className="self-end" style={{ background: "transparent" }}>
        <Button ref={button} type="button" data-part="outro-label" onClick={onOpen}>
          Show Analysis
        </Button>
      </Hardware>
    </div>
  )
}

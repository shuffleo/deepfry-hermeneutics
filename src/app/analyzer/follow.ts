import { useLayoutEffect, type RefObject } from "react"
import { useSetting } from "@/settings/store"

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

// Scrolls the least that brings the row into view, above the blur when the list ends under one.
function keepInView(viewport: HTMLElement, row: HTMLElement, blurShare: number) {
  const v = viewport.getBoundingClientRect()
  const r = row.getBoundingClientRect()
  const bottom = v.bottom - v.height * blurShare
  const by = r.top < v.top ? r.top - v.top : r.bottom > bottom ? r.bottom - bottom : 0
  if (by) viewport.scrollBy({ top: by, behavior: matchMedia(REDUCED_MOTION).matches ? "instant" : "smooth" })
}

// PN10: with panel.follow on, a list keeps its current row in view as the playhead moves.
export function useFollow(viewport: RefObject<HTMLElement | null>, current: string | null) {
  const follow = useSetting("panel.follow")
  const blur = useSetting("delight.blur")
  const blurHeight = useSetting("delight.blurHeight")
  useLayoutEffect(() => {
    const el = viewport.current
    const row = current === null ? null : el?.querySelector<HTMLElement>(`[data-row="${CSS.escape(current)}"]`)
    if (follow && el && row && el.clientHeight > 0) keepInView(el, row, blur ? blurHeight / 100 : 0)
  }, [viewport, current, follow, blur, blurHeight])
}

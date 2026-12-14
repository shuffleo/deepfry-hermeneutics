// DL5, after motion-primitives' AnimatedBackground (MIT, Copyright (c) 2024 ibelick), rebuilt on GSAP: one highlight
// spans the row of tabs, and a clip-path inset narrows it to the chosen tab and slides it with a slight overshoot.
import { gsap } from "gsap"
import { useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useSetting } from "@/settings/store"

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

export function TabHighlight({ within, index }: { within: HTMLElement | null; index: number }) {
  const ms = useSetting("delight.tabMs")
  const overshoot = useSetting("delight.tabOvershoot")
  const [list, setList] = useState<HTMLElement | null>(null)
  const el = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)

  useLayoutEffect(() => setList(within?.querySelector<HTMLElement>('[data-kit="tabs-list"]') ?? null), [within])

  useLayoutEffect(() => {
    const hl = el.current
    if (!hl || !list) return
    const clipTo = () => {
      const tab = list.querySelectorAll<HTMLElement>('[data-kit="tab"]')[index]
      if (!tab) return null
      const h = hl.getBoundingClientRect()
      const t = tab.getBoundingClientRect()
      return `inset(0px ${h.right - t.right}px 0px ${t.left - h.left}px)`
    }
    const clip = clipTo()
    if (!clip) return
    if (!placed.current || matchMedia(REDUCED_MOTION).matches) gsap.set(hl, { clipPath: clip, overwrite: "auto" })
    else gsap.to(hl, { clipPath: clip, duration: ms / 1000, ease: `back.out(${overshoot})`, overwrite: "auto" })
    placed.current = true
    // A resize moves the tabs and the highlight follows at once. The observer's first call is not a resize, and
    // would cut the slide short.
    let first = true
    const ro = new ResizeObserver(() => {
      if (first) return void (first = false)
      const next = clipTo()
      if (next) gsap.set(hl, { clipPath: next, overwrite: "auto" })
    })
    ro.observe(list)
    return () => ro.disconnect()
  }, [list, index, ms, overshoot])

  return list ? createPortal(<span ref={el} data-part="tab-highlight" aria-hidden />, list) : null
}

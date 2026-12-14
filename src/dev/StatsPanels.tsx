import { useEffect, useRef, useState } from "react"
import Stats from "stats.js"
import { unreachable } from "@/model/unreachable"
import type { Settings } from "@/settings/registry"
import { useSetting } from "@/settings/store"

// DEC is the engine's decoded megabytes and DROP the frames it missed in the last second. Both read 0 until the engine lands.
export type DevMetrics = { decodedMb: number; dropped: number }

const NONE = (): DevMetrics => ({ decodedMb: 0, dropped: 0 })

function place(el: HTMLElement, corner: Settings["dev.statsCorner"]) {
  const top = "env(safe-area-inset-top, 0px)"
  const bottom = "env(safe-area-inset-bottom, 0px)"
  const left = "env(safe-area-inset-left, 0px)"
  const right = "env(safe-area-inset-right, 0px)"
  const set = (t: string, r: string, b: string, l: string) => Object.assign(el.style, { top: t, right: r, bottom: b, left: l })
  switch (corner) {
    case "top-left":
      return set(top, "auto", "auto", left)
    case "top-right":
      return set(top, right, "auto", "auto")
    case "bottom-left":
      return set("auto", "auto", bottom, left)
    case "bottom-right":
      return set("auto", right, bottom, "auto")
    default:
      return unreachable(corner)
  }
}

export default function StatsPanels({ metrics = NONE }: { metrics?: () => DevMetrics }) {
  const corner = useSetting("dev.statsCorner")
  const read = useRef(metrics)
  read.current = metrics
  const [dom, setDom] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const stats = new Stats()
    const dec = stats.addPanel(new Stats.Panel("DEC", "#4fd1c5", "#062a28"))
    const drop = stats.addPanel(new Stats.Panel("DROP", "#f6a04d", "#2d1605"))
    stats.showPanel(0)
    stats.dom.dataset.dev = "stats"
    document.body.append(stats.dom)
    setDom(stats.dom)

    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      stats.update()
      if (now - last >= 1000) {
        last = now
        const m = read.current()
        dec.update(m.decodedMb, 1024)
        drop.update(m.dropped, 60)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      stats.dom.remove()
    }
  }, [])

  useEffect(() => {
    if (dom) place(dom, corner)
  }, [dom, corner])

  return null
}

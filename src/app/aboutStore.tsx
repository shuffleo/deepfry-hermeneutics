import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from "react"
import { useSetting } from "@/settings/store"
import { useEditor } from "./context"

export type AboutPhase = "closed" | "open" | "closing"

// The About dialog's state, shared by the ABOUT key in the panel's toolbar and the one in the sheet's top bar. The
// dialog stays mounted while it is closing, until its exit has played, and the key that opened it is the morph's
// anchor (AB3) and gets focus back.
function createAbout() {
  let phase: AboutPhase = "closed"
  let key: HTMLElement | null = null
  const listeners = new Set<() => void>()
  const set = (next: AboutPhase) => {
    if (next === phase) return
    phase = next
    for (const fn of listeners) fn()
  }
  return {
    phase: () => phase,
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => void listeners.delete(fn)
    },
    open: () => set("open"),
    close: () => phase === "open" && set("closing"),
    settled: () => phase === "closing" && set("closed"),
    reset: () => set("closed"),
    key: () => key,
    anchor(el: HTMLElement | null) {
      if (!el) return
      key = el
      return () => {
        if (key === el) key = null
      }
    },
  }
}

export const about = createAbout()

export function useAboutPhase() {
  return useSyncExternalStore(about.subscribe, about.phase, about.phase)
}

// AB1: opening About pauses playback, unless about.pauses is off.
export function useOpenAbout() {
  const { player } = useEditor()
  const pauses = useSetting("about.pauses")
  return () => {
    if (pauses) player.send({ type: "PAUSE" })
    about.open()
  }
}

const loadAbout = () => import("./About")
const About = lazy(loadAbout)
export const preloadAbout = () => void loadAbout()

// The dialog comes in its own chunk with GSAP and Flip, fetched once the editor is idle or as soon as About is
// wanted, whichever is first.
export function AboutDialog() {
  const phase = useAboutPhase()
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    const ready = () => setIdle(true)
    const id = "requestIdleCallback" in window ? requestIdleCallback(ready, { timeout: 2000 }) : setTimeout(ready, 500)
    return () => {
      if ("cancelIdleCallback" in window) cancelIdleCallback(id)
      else clearTimeout(id)
      about.reset()
    }
  }, [])
  if (!idle && phase === "closed") return null
  return (
    <Suspense fallback={null}>
      <About />
    </Suspense>
  )
}

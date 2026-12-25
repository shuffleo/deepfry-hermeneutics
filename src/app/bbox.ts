import { createContext, useContext, useSyncExternalStore } from "react"
import { devFlag } from "@/dev/flag"
import { useSetting } from "@/settings/store"

// ST1: the explicit BBOX preference, independent of temporary mobile overlays. It starts off on every load and is not saved.
function createBbox() {
  let on = false
  const listeners = new Set<() => void>()
  return {
    on: () => on,
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => void listeners.delete(fn)
    },
    set(next: boolean) {
      if (next === on) return
      on = next
      for (const fn of listeners) fn()
    },
    toggle() {
      this.set(!on)
    },
  }
}

export const bbox = createBbox()

export function useBboxEnabled(): boolean {
  const enabled = useSetting("bbox.enabled")
  return enabled && devFlag(location.search)
}

export function useBbox(): boolean {
  const enabled = useBboxEnabled()
  const manual = useSyncExternalStore(bbox.subscribe, bbox.on, bbox.on)
  return enabled && manual
}

// The analyzer requests temporary visibility only while its compact Tags
// view is open. Neither the toolbar nor the desktop panel reads this override.
export const AutomaticBbox = createContext(false)

export function useBboxVisible(): boolean {
  const enabled = useBboxEnabled()
  const manual = useBbox()
  const automatic = useContext(AutomaticBbox)
  return enabled && (manual || automatic)
}

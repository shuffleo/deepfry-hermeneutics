import { createContext, useContext, useSyncExternalStore } from "react"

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

export function useBbox(): boolean {
  return useSyncExternalStore(bbox.subscribe, bbox.on, bbox.on)
}

// The analyzer requests temporary visibility only while its compact Tags
// view is open. Neither the toolbar nor the desktop panel reads this override.
export const AutomaticBbox = createContext(false)

export function useBboxVisible(): boolean {
  const manual = useBbox()
  const automatic = useContext(AutomaticBbox)
  return manual || automatic
}

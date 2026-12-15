import { useSyncExternalStore } from "react"

// ST1: whether BBOX draws the frame's boxes. It starts off on every load and is not saved.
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

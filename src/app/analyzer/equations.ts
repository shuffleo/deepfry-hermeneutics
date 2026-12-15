import { useEffect, useSyncExternalStore } from "react"
import type { RenderedEquation } from "./equations.mathml"

// The hover cards' math is a chunk of its own, fetched once the editor is idle or a name is first meant, so the first
// paint carries none of it. It shows once the card's face has the glyphs it sets: WebKit lays inline math out with
// the fallback's widths and keeps them when the face's own arrive later.
const FACE = `11px "Spec Mono"`
let loaded: Record<string, RenderedEquation> | null = null
let pending: Promise<void> | null = null
const listeners = new Set<() => void>()

export function loadEquations(): Promise<void> {
  pending ??= import("./equations.mathml")
    .then(async (m) => {
      await document.fonts?.load(FACE, m.GLYPHS).catch(() => [])
      loaded = m.EQUATIONS
      for (const l of listeners) l()
    })
    .catch(() => {
      pending = null
    })
  return pending
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
const read = () => loaded

export const useEquations = () => useSyncExternalStore(subscribe, read, read)

export function useEquationsWhenIdle() {
  useEffect(() => {
    if (!("requestIdleCallback" in window)) {
      const id = setTimeout(() => void loadEquations(), 500)
      return () => clearTimeout(id)
    }
    const id = requestIdleCallback(() => void loadEquations(), { timeout: 2000 })
    return () => cancelIdleCallback(id)
  }, [])
}

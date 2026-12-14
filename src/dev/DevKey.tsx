import { lazy, Suspense, useCallback, useState } from "react"
import { createPortal } from "react-dom"
import { Toggle } from "@ui-sdk/react/toggle"
import { Icon } from "@/app/icons/Icon"
import { DEVMODE_KEY } from "@/settings/storage"
import type { DevMetrics } from "./StatsPanels"

const StatsPanels = lazy(() => import("./StatsPanels"))
const Pane = lazy(() => import("./Pane"))

function readOn() {
  try {
    return localStorage.getItem(DEVMODE_KEY) === "on"
  } catch {
    return false
  }
}

function saveOn(on: boolean) {
  try {
    if (on) localStorage.setItem(DEVMODE_KEY, "on")
    else localStorage.removeItem(DEVMODE_KEY)
  } catch {
    // Private browsing can refuse writes; the key still works for this visit.
  }
}

// DV1: the flag only shows this key. Developer mode is off until it is pressed, and its state persists.
export default function DevKey({ metrics }: { metrics?: () => DevMetrics }) {
  const [on, setOn] = useState(readOn)
  const [root, setRoot] = useState<Element | null>(null)
  const findRoot = useCallback((el: HTMLElement | null) => setRoot(el?.closest('[data-skin="hardware"]') ?? null), [])

  return (
    <div data-kit="toolbar" ref={findRoot}>
      <Toggle
        data-kit="toggle"
        aria-label="Developer mode"
        pressed={on}
        onPressedChange={(next) => {
          setOn(next)
          saveOn(next)
        }}
      >
        <Icon name="code" />
      </Toggle>
      {on &&
        root &&
        createPortal(
          <Suspense fallback={null}>
            <StatsPanels metrics={metrics} />
            <Pane />
          </Suspense>,
          root,
        )}
    </div>
  )
}

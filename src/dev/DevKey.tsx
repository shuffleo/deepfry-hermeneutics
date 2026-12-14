import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { Toggle } from "@ui-sdk/react/toggle"
import { Icon } from "@/app/icons/Icon"
import { DEVMODE_KEY } from "@/settings/storage"
import { settingsStore } from "@/settings/store"
import type { DevMetrics } from "./StatsPanels"
import "./pane.css"

const StatsPanels = lazy(() => import("./StatsPanels"))
const Pane = lazy(() => import("./Pane"))

function readOn(): boolean {
  try {
    const saved = localStorage.getItem(DEVMODE_KEY)
    if (saved === "on" || saved === "off") return saved === "on"
  } catch {
    // Private browsing can refuse reads; dev.paneOpen decides.
  }
  return settingsStore().get()["dev.paneOpen"]
}

function saveOn(on: boolean) {
  try {
    localStorage.setItem(DEVMODE_KEY, on ? "on" : "off")
  } catch {
    // Private browsing can refuse writes; the key still works for this visit.
  }
}

// One state for both keys, since the arrangement moves the key between the right edge and the top bar.
let on: boolean | undefined
const listeners = new Set<() => void>()
const devMode = {
  get: () => (on ??= readOn()),
  set(next: boolean) {
    on = next
    saveOn(next)
    for (const l of listeners) l()
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}

export type DevKeyPlace = "edge" | "bar"

// DV1, DV2, DV4: the flag only shows this key. Pressing it brings Stats.js and the pane in together, and pressing it
// again takes both away; the state persists. At the right edge it is a round chevron that rides the pane's edge and
// turns to close it. In the phone's top bar it is DEV, and the pane is a bottom sheet.
export default function DevKey({ metrics, place }: { metrics?: () => DevMetrics; place: DevKeyPlace }) {
  const pressed = useSyncExternalStore(devMode.subscribe, devMode.get)
  const [root, setRoot] = useState<Element | null>(null)
  const [paneMounted, setPaneMounted] = useState(pressed)
  const findRoot = useCallback((el: HTMLElement | null) => setRoot(el?.closest('[data-skin="hardware"]') ?? null), [])
  useEffect(() => {
    if (pressed) setPaneMounted(true)
  }, [pressed])

  return (
    <>
      <span hidden ref={findRoot} />
      {place === "edge" ? (
        <Toggle data-kit="button" data-dev="key" data-shape="round" aria-label="Developer mode" pressed={pressed} onPressedChange={devMode.set}>
          <Icon name={pressed ? "chevron_right" : "chevron_left"} />
        </Toggle>
      ) : (
        <Toggle data-kit="toggle" data-part="key" aria-label="Developer mode" pressed={pressed} onPressedChange={devMode.set}>
          <span aria-hidden>Dev</span>
        </Toggle>
      )}
      {root &&
        createPortal(
          <Suspense fallback={null}>
            {pressed && <StatsPanels metrics={metrics} />}
            {/* Mounted from the first press on, so a second press mid-entrance reverses the slide from where it is. */}
            {paneMounted && <Pane open={pressed} sheet={place === "bar"} onClose={() => devMode.set(false)} />}
          </Suspense>,
          root,
        )}
    </>
  )
}

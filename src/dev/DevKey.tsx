import { lazy, Suspense, useCallback, useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { Toggle } from "@ui-sdk/react/toggle"
import { Icon } from "@/app/icons/Icon"
import { devMode, useDevMode } from "./mode"
import { useAnnotationSession } from "./session"
import type { DevMetrics } from "./StatsPanels"
import "./pane.css"

const StatsPanels = lazy(() => import("./StatsPanels"))
const Pane = lazy(() => import("./Pane"))

export type DevKeyPlace = "edge" | "bar"

// DV1, DV2, DV4: the flag only shows this key. Pressing it brings Stats.js and the pane in together, and pressing it
// again takes both away; the state persists. At the right edge it is a round chevron that rides the pane's edge and
// turns to close it. In the phone's top bar it is DEV, and the pane is a bottom sheet.
export default function DevKey({ metrics, place }: { metrics?: () => DevMetrics; place: DevKeyPlace }) {
  const pressed = useDevMode()
  useAnnotationSession()
  const [root, setRoot] = useState<Element | null>(null)
  const [paneMounted, setPaneMounted] = useState(pressed)
  const [drawerDismissed, setDrawerDismissed] = useState(false)
  const findRoot = useCallback((el: HTMLElement | null) => setRoot(el?.closest('[data-skin="hardware"]') ?? null), [])
  useEffect(() => {
    if (pressed) setPaneMounted(true)
    else setDrawerDismissed(false)
  }, [pressed])

  return (
    <>
      <span hidden ref={findRoot} />
      {place === "edge" ? (
        <Toggle data-kit="button" data-dev="key" data-shape="round" aria-label="Developer mode" pressed={pressed} onPressedChange={devMode.set}>
          <Icon name={pressed ? "chevron_right" : "chevron_left"} />
        </Toggle>
      ) : (
        <Toggle data-kit="toggle" data-part="key" aria-label="Dev — Developer mode" pressed={pressed} onPressedChange={devMode.set}>
          <span aria-hidden>Dev</span>
        </Toggle>
      )}
      {root &&
        createPortal(
          <Suspense fallback={null}>
            {pressed && <StatsPanels metrics={metrics} />}
            {/* Mounted from the first press on, so a second press mid-entrance reverses the slide from where it is. */}
            {paneMounted && <Pane open={pressed && !drawerDismissed} sheet={place === "bar"} onClose={() => setDrawerDismissed(true)} />}
          </Suspense>,
          root,
        )}
    </>
  )
}

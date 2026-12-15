import { lazy, Suspense, useContext, useMemo } from "react"
import type { DevKeyPlace } from "@/dev/DevKey"
import { devFlag } from "@/dev/flag"
import { devMetrics } from "@/engine/engine"
import { Editor } from "../context"

// DV9: null in the production build, so the key, Stats.js and the pane are never emitted.
const DevKey = __HK_DEVMODE__ ? lazy(() => import("@/dev/DevKey")) : null

// DV1, DV2: the developer mode key exists only under ?devmode=true, and nothing else from src/dev loads without it.
export function DevKeySlot({ place }: { place: DevKeyPlace }) {
  const player = useContext(Editor)?.player
  const metrics = useMemo(() => player && devMetrics(player), [player])
  if (!DevKey || !devFlag(location.search)) return null
  return (
    <Suspense fallback={null}>
      <DevKey metrics={metrics} place={place} />
    </Suspense>
  )
}

import { lazy, Suspense, useContext, useMemo } from "react"
import type { DevKeyPlace } from "@/dev/DevKey"
import { devFlag } from "@/dev/flag"
import { devMetrics } from "@/engine/engine"
import { Editor } from "../context"

// Both builds keep these chunks behind the explicit runtime URL flag.
const DevKey = lazy(() => import("@/dev/DevKey"))

// DV1, DV2: the developer mode key exists only under ?devmode=true, and nothing else from src/dev loads without it.
export function DevKeySlot({ place }: { place: DevKeyPlace }) {
  const player = useContext(Editor)?.player
  const metrics = useMemo(() => player && devMetrics(player), [player])
  if (!devFlag(location.search)) return null
  return (
    <Suspense fallback={null}>
      <DevKey metrics={metrics} place={place} />
    </Suspense>
  )
}

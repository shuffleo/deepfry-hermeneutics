import { lazy, Suspense } from "react"
import { devFlag } from "@/dev/flag"
import type { TransportPart } from "./parts"

const DevKey = lazy(() => import("@/dev/DevKey"))

// DV1: the developer mode key exists only under ?devmode=true, and nothing else from src/dev loads without it.
function DevKeySlot() {
  if (!devFlag(location.search)) return null
  return (
    <Suspense fallback={null}>
      <DevKey />
    </Suspense>
  )
}

export const part: TransportPart = { slot: "end", order: 90, Component: DevKeySlot }

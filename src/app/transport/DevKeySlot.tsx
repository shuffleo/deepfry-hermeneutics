import { lazy, Suspense } from "react"
import { devFlag } from "@/dev/flag"
import { useEditor } from "../context"
import type { TransportPart } from "./parts"

const DevKey = lazy(() => import("@/dev/DevKey"))

// DV1: the developer mode key exists only under ?devmode=true, and nothing else from src/dev loads without it.
export function DevKeySlot() {
  if (!devFlag(location.search)) return null
  return (
    <Suspense fallback={null}>
      <DevKey />
    </Suspense>
  )
}

// DV2: the key ends the transport row, except on phones, where it sits in the top bar.
function DevKeyInTransport() {
  return useEditor().arrangement.layout === "phone" ? null : <DevKeySlot />
}

export const part: TransportPart = { slot: "end", order: 90, Component: DevKeyInTransport }

import { mediaUrl } from "@/model/media"
import type { Round, ViewManifest } from "@/model/types"
import type { StageTier } from "./tier"

export type NeedKind = "thumb" | "stage"
export type Need = { kind: NeedKind; round: Round; url: string }

// Need order: every thumb, then the stage tier for the device, each in play order. The zoom tier never preloads: it
// loads for the frame on screen only.
export function prefetchPlan(manifest: ViewManifest, { tier }: { tier: StageTier }): Need[] {
  const thumbs = manifest.frames.map((f): Need => ({ kind: "thumb", round: f.F_Round, url: mediaUrl(f.F_Src.thumb) }))
  const stage = manifest.frames.map((f): Need => ({ kind: "stage", round: f.F_Round, url: mediaUrl(f.F_Src[tier]) }))
  return [...thumbs, ...stage]
}

const JUMP_ORDER: readonly NeedKind[] = ["thumb", "stage"]

export type PrefetchQueue = {
  next(): Need | undefined
  // A tapped target goes to the front: its thumb if it is still waiting, then its still.
  jump(round: Round): void
  // Needs whose fetches were called off go back to the front, in their order.
  retry(needs: readonly Need[]): void
}

export function createPrefetchQueue(needs: readonly Need[]): PrefetchQueue {
  let waiting = [...needs]
  return {
    next: () => waiting.shift(),
    retry(needs) {
      waiting = [...needs, ...waiting]
    },
    jump(round) {
      const target = waiting.filter((n) => n.round === round).sort((a, b) => JUMP_ORDER.indexOf(a.kind) - JUMP_ORDER.indexOf(b.kind))
      waiting = [...target, ...waiting.filter((n) => n.round !== round)]
    },
  }
}

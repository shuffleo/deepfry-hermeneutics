import { mediaUrl } from "@/model/media"
import type { Round, ViewManifest } from "@/model/types"
import type { StageTier } from "./tier"

export type NeedKind = "thumb" | "stage" | "clip"
// A clip need's round is the frame its transition leaves.
export type Need = { kind: NeedKind; round: Round; url: string }

// Need order: every thumb, then the stage tier for the device, then the forward clips, each in play order. The zoom
// tier never preloads: it loads for the frame on screen only.
export function prefetchPlan(manifest: ViewManifest, { tier }: { tier: StageTier }): Need[] {
  const thumbs = manifest.frames.map((f): Need => ({ kind: "thumb", round: f.F_Round, url: mediaUrl(f.F_Src.thumb) }))
  const stage = manifest.frames.map((f): Need => ({ kind: "stage", round: f.F_Round, url: mediaUrl(f.F_Src[tier]) }))
  const clips =
    manifest.view.V_Mode === "video"
      ? manifest.transitions.flatMap((t): Need[] => (t.T_Clip ? [{ kind: "clip", round: t.T_From, url: mediaUrl(t.T_Clip.C_Src.fwd!) }] : []))
      : []
  return [...thumbs, ...stage, ...clips]
}

const JUMP_ORDER: readonly NeedKind[] = ["thumb", "stage", "clip"]

export type PrefetchQueue = {
  next(): Need | undefined
  push(need: Need): void
  // A tapped target goes to the front: its thumb if it is still waiting and its still. The clip that leaves it follows
  // the thumbs still waiting.
  jump(round: Round): void
}

export function createPrefetchQueue(needs: readonly Need[]): PrefetchQueue {
  let waiting = [...needs]
  return {
    next: () => waiting.shift(),
    push: (need) => void waiting.push(need),
    jump(round) {
      const target = waiting.filter((n) => n.round === round).sort((a, b) => JUMP_ORDER.indexOf(a.kind) - JUMP_ORDER.indexOf(b.kind))
      const rest = waiting.filter((n) => n.round !== round)
      // Thumbs are tiny and every scrub falls back on them (TL15), so a clip never jumps ahead of one still waiting.
      const thumbsEnd = rest.findLastIndex((n) => n.kind === "thumb") + 1
      const clips = target.filter((n) => n.kind === "clip")
      waiting = [...target.filter((n) => n.kind !== "clip"), ...rest.slice(0, thumbsEnd), ...clips, ...rest.slice(thumbsEnd)]
    },
  }
}

import { unreachable } from "@/model/unreachable"
import type { Settings } from "@/settings/registry"

export type Seam = { kind: "cut" } | { kind: "fade"; ms: number }

// MD4: a hard cut where the boundary's SSIM reaches seam.cutSsim, otherwise a short crossfade. A boundary nobody has
// scored yet fades, since a fade never shows a jump.
export function seamAt(score: number | undefined, s: Pick<Settings, "seam.cutSsim" | "seam.fadeMs">): Seam {
  return score !== undefined && score >= s["seam.cutSsim"] ? { kind: "cut" } : { kind: "fade", ms: s["seam.fadeMs"] }
}

// How much of the incoming clip shows, sinceMs after the boundary.
export function seamMix(seam: Seam, sinceMs: number): number {
  switch (seam.kind) {
    case "cut":
      return 1
    case "fade":
      return seam.ms <= 0 ? 1 : Math.min(1, Math.max(0, sinceMs / seam.ms))
    default:
      return unreachable(seam)
  }
}

import type { LayoutClass } from "@/app/useLayoutClass"
import { round, type Round } from "@/model/types"
import type { Settings } from "@/settings/registry"

type DecodeSettings = Pick<Settings, "decode.radius.touch" | "decode.radius.desktop" | "decode.recent.touch" | "decode.recent.desktop">

// MD5: the stills kept decoded at the stage tier around the playhead, plus the last few tapped. Thumbs are always
// decoded and are not part of the window.
export function decodeWindow(
  { at, layout, recent, rounds }: { at: Round; layout: LayoutClass; recent: readonly Round[]; rounds: number },
  s: DecodeSettings,
): Round[] {
  const desktop = layout === "desktop"
  const radius = desktop ? s["decode.radius.desktop"] : s["decode.radius.touch"]
  const keep = desktop ? s["decode.recent.desktop"] : s["decode.recent.touch"]
  const out = new Set<number>()
  for (let r = Math.max(1, at - radius); r <= Math.min(rounds, at + radius); r++) out.add(r)
  for (const r of keep > 0 ? recent.slice(-keep) : []) out.add(r)
  return [...out].sort((a, b) => a - b).map(round)
}

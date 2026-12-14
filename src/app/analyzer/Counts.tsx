import type { CSSProperties } from "react"
import { tally } from "@/model/stats"
import { round } from "@/model/types"
import { useSetting } from "@/settings/store"
import { useLabels } from "../annotate"
import { useEditor } from "../context"
import { useReachedRound } from "./playhead"

// PN3: with panel.third on COUNTS, Leo's labels counted on the frame the playhead has reached, from the boxes over
// the BBOX floor.
export function Counts() {
  const { manifest } = useEditor()
  const minConf = useSetting("bbox.minConf")
  const reached = useReachedRound()
  const labels = useLabels()
  const counts = tally(manifest.stats, round(reached), minConf)
  return (
    <dl data-part="readouts" data-count>
      {labels
        .filter((l) => l.L_Src !== "ram")
        .map((l) => (
          <div key={l.L_Id} data-part="readout" style={{ "--metric": l.L_Color } as CSSProperties}>
            <dt>{l.L_Name}</dt>
            <dd>
              <span data-part="readout-value">{counts.get(l.L_Id)?.count ?? 0}</span>
            </dd>
          </div>
        ))}
    </dl>
  )
}

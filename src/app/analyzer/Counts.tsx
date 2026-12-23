import type { CSSProperties } from "react"
import { tally } from "@/model/stats"
import { round } from "@/model/types"
import { useSetting } from "@/settings/store"
import { useLabels } from "../annotate"
import { useEditor } from "../context"
import { LabelName } from "../LabelName"
import { useReachedRound } from "./playhead"
import { ScrollList } from "./ScrollList"

// PN3: with panel.third on COUNTS, Leo's labels counted on the frame the playhead has reached, from the boxes over
// the BBOX floor, most to least. Equal counts keep the labels' catalog order.
export function Counts() {
  const { manifest } = useEditor()
  const minConf = useSetting("bbox.minConf")
  const reached = useReachedRound()
  const labels = useLabels()
  const counts = tally(manifest.stats, round(reached), minConf, manifest.run?.D_BoxThr ?? minConf)
  const rows = labels
    .filter((l) => l.L_Src !== "ram")
    .map((label) => ({ label, count: counts.get(label.L_Id)?.count ?? 0 }))
    .toSorted((a, b) => b.count - a.count)
  return (
    <ScrollList part="counts" end="fade" focusable>
      <dl data-part="readouts" data-count>
        {rows.map(({ label, count }) => (
          <div key={label.L_Id} data-part="readout" data-label={label.L_Id} style={{ "--metric": label.L_Color } as CSSProperties}>
            <dt>
              <LabelName label={label} />
            </dt>
            <dd>
              <span data-part="readout-value">{count}</span>
            </dd>
          </div>
        ))}
      </dl>
    </ScrollList>
  )
}

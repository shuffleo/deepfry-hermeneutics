import type { CSSProperties } from "react"
import { HoverCard } from "@/kit/ui/hover-card"
import { cardTitle, formatReadout, readoutName, shownValue } from "@/model/metrics"
import type { MetricSpec } from "@/model/types"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { useReachedRound } from "./playhead"

// PN4, PN5: three readouts for the frame the playhead has reached, each name opening the kit's hover card with what
// the measure is, its formula, what high and low mean, and its source. A tap opens it on a touch screen. The card's
// text is also in the readout for screen readers, since a hover card is not announced.
export function Readouts({ metrics }: { metrics: readonly MetricSpec[] }) {
  const { manifest } = useEditor()
  const names = useSetting("panel.names")
  const similarity = useSetting("metrics.similarity")
  const reached = useReachedRound()
  return (
    <dl data-part="readouts">
      {metrics.map((spec) => {
        const stored = manifest.measures.find((m) => m.G_Id === spec.G_Id)?.G_Values[reached - 1]
        const value = stored === undefined ? undefined : shownValue(spec.G_Id, stored, similarity)
        const name = readoutName(spec, names)
        return (
          <div key={spec.G_Id} data-part="readout" data-metric={spec.G_Id} style={{ "--metric": spec.G_Color } as CSSProperties}>
            <dt>
              <HoverCard triggerKit="readout-name" trigger={<span>{name}</span>}>
                <strong style={{ "--i": 0 } as CSSProperties}>{cardTitle(spec, names)}</strong>
                <p style={{ "--i": 1 } as CSSProperties}>{spec.G_What}</p>
                <p data-part="card-formula" style={{ "--i": 2 } as CSSProperties}>
                  {spec.G_Formula}
                </p>
                <p style={{ "--i": 3 } as CSSProperties}>Higher: {spec.G_High}</p>
                <p style={{ "--i": 4 } as CSSProperties}>Lower: {spec.G_Low}</p>
                <span data-kit="hover-lcd-status" style={{ "--i": 5 } as CSSProperties}>
                  {spec.G_Cite}
                </span>
              </HoverCard>
            </dt>
            <dd>
              <span data-part="readout-value">{value === undefined ? "–" : formatReadout(spec, value)}</span>
              <span className="sr-only">
                {` ${spec.G_What} Higher: ${spec.G_High} Lower: ${spec.G_Low}`}
              </span>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

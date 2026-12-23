import { useEffect, useRef } from "react"
import { linePath, markerAt } from "@/model/chart"
import { ruptures, shownValue } from "@/model/metrics"
import { anchorAt, rounds } from "@/model/timeline"
import type { MetricSpec } from "@/model/types"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"

const W = 300
const H = 100
// The measure whose dips mark DECAY's ruptures: each frame's SSIM to the frame before.
const STEP = "stepSsim"

// PN7: the tab's three measures across the frames, each line in its color between its own lowest and highest values,
// with a white line at the playhead and, on DECAY, a tick under each rupture. The playhead line moves on the DOM from
// the player's own updates, so playback renders no React. The readouts carry the numbers, so the chart is decorative.
export function MetricChart({ metrics, decay }: { metrics: readonly MetricSpec[]; decay: boolean }) {
  const { manifest, timeline, player } = useEditor()
  const showRuptures = useSetting("chart.ruptures") && decay
  const below = useSetting("chart.ruptureBelow")
  const similarity = useSetting("metrics.similarity")
  const track = useRef<HTMLSpanElement>(null)
  const total = rounds(timeline)

  useEffect(() => {
    const move = () => {
      if (track.current) track.current.style.translate = `${markerAt(anchorAt(timeline, player.snapshot().at), total) * 100}% 0`
    }
    move()
    return player.subscribe(move)
  }, [player, timeline, total])

  const series = metrics.flatMap((spec) => {
    const values = manifest.measures.find((m) => m.G_Id === spec.G_Id)?.G_Values
    return values ? [{ spec, values: values.map((v) => shownValue(spec.G_Id, v, similarity)) }] : []
  })
  const step = manifest.measures.find((m) => m.G_Id === STEP)?.G_Values
  const ticks = showRuptures && step ? ruptures(step, below) : []

  return (
    <div data-part="chart" aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {series.map(({ spec, values }) => (
          <path key={spec.G_Id} data-metric={spec.G_Id} d={linePath(values, W * (values.length - 1) / Math.max(1, total - 1), H)} stroke={spec.G_Color} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {ticks.map((r) => (
        <span key={r} data-part="rupture" data-round={r} style={{ left: `${((r - 1) / Math.max(1, total - 1)) * 100}%` }} />
      ))}
      <span data-part="chart-track" ref={track}>
        <span data-part="chart-playhead" />
      </span>
    </div>
  )
}

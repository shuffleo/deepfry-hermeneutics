import { useEffect, useId, useRef, type CSSProperties } from "react"
import { linePath, markerAt } from "@/model/chart"
import { anchorAt, rounds } from "@/model/timeline"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { useReachedRound } from "./playhead"

const W = 300
const H = 72

// ST5: the chosen measure across the rounds as a line, with a marker at the playhead. The marker moves on the DOM
// from the player's own updates, so playback renders no React.
export function NoiseChart() {
  const { manifest, timeline, player } = useEditor()
  const chosen = useSetting("stats.measure")
  const reached = useReachedRound()
  const track = useRef<HTMLSpanElement>(null)
  const captionId = useId()
  const measure = manifest.measures.find((m) => m.G_Id === chosen) ?? manifest.measures[0]
  const spec = manifest.metrics.find((s) => s.G_Id === measure?.G_Id)
  const total = rounds(timeline)

  useEffect(() => {
    const move = () => {
      if (track.current) track.current.style.transform = `translateX(${markerAt(anchorAt(timeline, player.snapshot().at), total) * 100}%)`
    }
    move()
    return player.subscribe(move)
  }, [player, timeline, total])

  if (!measure) return <p data-part="empty">No measures on this view yet.</p>
  const value = measure.G_Values[reached - 1]
  return (
    <figure data-part="noise-chart" aria-labelledby={captionId} style={{ "--measure": spec?.G_Color } as CSSProperties}>
      <figcaption id={captionId}>
        <span data-part="chart-name">{spec?.G_Name ?? measure.G_Id}</span>
        <span data-part="chart-value">
          {value === undefined ? "" : `${formatValue(value)} on frame ${reached}`}
        </span>
      </figcaption>
      <div data-part="chart-plot" aria-hidden>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          <path d={linePath(measure.G_Values, W, H)} vectorEffect="non-scaling-stroke" />
        </svg>
        <span data-part="chart-track" ref={track}>
          <span data-part="chart-marker" />
        </span>
      </div>
    </figure>
  )
}

const formatValue = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2))

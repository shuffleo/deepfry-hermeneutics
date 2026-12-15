import { gsap } from "gsap"
import { useId, useLayoutEffect, useMemo, useRef, type CSSProperties } from "react"
import { BarGraph } from "@/kit/ui/bar-graph"
import { Lcd, LcdDigits } from "@/kit/ui/lcd"
import { boxesAt, seriesOf, tally } from "@/model/stats"
import { rounds } from "@/model/timeline"
import { round, type StatLabel } from "@/model/types"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { useInspect, useInspector } from "./inspect"
import { useOnFrame, useReachedRound } from "./playhead"

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

type Row = { label: StatLabel; count: number; total: number; peak: number; pressed: boolean; empty: boolean }

// ST2: each count label with its count on the frame the playhead has reached against its peak, and the running total.
// `limit` keeps the top rows, for the phone card.
export function StatsCounts({ limit }: { limit?: number }) {
  const { manifest, timeline } = useEditor()
  const inspector = useInspector()
  const inspect = useInspect()
  const reached = useReachedRound()
  const onFrame = useOnFrame()
  const labels = useMemo(() => manifest.statLabels.filter((l) => l.L_Kind === "count"), [manifest.statLabels])
  const peaks = useMemo(
    () => new Map(labels.map((l) => [l.L_Id, Math.max(0, ...seriesOf(manifest.stats, l.L_Id, rounds(timeline), 0, manifest.run.D_BoxThr))])),
    [labels, manifest.stats, manifest.run.D_BoxThr, timeline],
  )
  const counts = useMemo(() => tally(manifest.stats, round(reached), 0, manifest.run.D_BoxThr), [manifest.stats, manifest.run.D_BoxThr, reached])

  const rows: Row[] = labels.slice(0, limit).map((label) => {
    const { count, total } = counts.get(label.L_Id) ?? { count: 0, total: 0 }
    const pressed = inspect.tag === "stat" && inspect.label === label.L_Id
    // ST9: on a frame with none of the label's boxes, the pressed row says so.
    const empty = pressed && onFrame > 0 && boxesAt(manifest.stats, label.L_Id, round(onFrame), 0, manifest.run.D_BoxThr).length === 0
    return { label, count, total, peak: peaks.get(label.L_Id) ?? 0, pressed, empty }
  })
  if (!rows.length) return <p data-part="empty">No counts on this view yet.</p>
  return (
    <ul data-part="stat-rows">
      {rows.map((r) => (
        <StatRow key={r.label.L_Id} {...r} onTap={() => inspector.tapStat(r.label.L_Id)} />
      ))}
    </ul>
  )
}

function StatRow({ label, count, total, peak, pressed, empty, onTap }: Row & { onTap: () => void }) {
  const segments = useSetting("stats.segments")
  const tweenMs = useSetting("stats.tweenMs")
  const meter = useRef<HTMLSpanElement>(null)
  const emptyId = useId()
  const share = peak > 0 ? count / peak : 0
  const digits = String(count).padStart(Math.max(2, String(peak).length), "0")

  // ST4: the lit segments move to the new share over stats.tweenMs, or at once under reduced motion. GSAP owns --v on
  // the bar; React renders it once at 0 and never again, so a render never cuts a tween short.
  useLayoutEffect(() => {
    const bar = meter.current?.querySelector('[data-kit="bar-graph-bar"]')
    if (!bar) return
    if (matchMedia(REDUCED_MOTION).matches) gsap.set(bar, { "--v": share })
    else gsap.to(bar, { "--v": share, duration: tweenMs / 1000, ease: "none", overwrite: "auto" })
  }, [share, tweenMs])

  return (
    <li>
      <button
        type="button"
        data-part="stat-row"
        data-label={label.L_Id}
        data-count={count}
        data-total={total}
        aria-pressed={pressed}
        aria-label={`${label.L_Name}, ${count} on this frame, ${total} so far`}
        aria-describedby={empty ? emptyId : undefined}
        onClick={onTap}
        style={{ "--label": label.L_Color } as CSSProperties}
      >
        <span data-part="stat-chip" aria-hidden />
        <span data-part="stat-name">{label.L_Name}</span>
        <span data-part="stat-total">{total} so far</span>
        {empty && (
          <span data-part="stat-empty" id={emptyId}>
            No boxes on this frame
          </span>
        )}
        <span data-part="stat-meter" ref={meter} aria-hidden>
          <BarGraph values={[0]} segments={segments} label={label.L_Name} />
        </span>
        <Lcd size="sm" aria-hidden>
          <LcdDigits value={digits} ghost={digits.replace(/\d/g, "8")} />
        </Lcd>
      </button>
    </li>
  )
}

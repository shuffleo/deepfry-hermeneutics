import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type KeyboardEvent } from "react"
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs"
import { markerAt } from "@/model/chart"
import { anchorAt } from "@/model/timeline"
import { categoryFigures, chartMaximum, chartRanks, comparableRun, cumulativePath, cumulativeYAt, nearestTagLine, tagDataset, tagFigures, type CategoryFigure, type TagDataset, type TagFigure, type TagScope } from "@/model/tagAnalysis"
import type { ViewManifest } from "@/model/types"
import { useSetting } from "@/settings/store"
import { useLabels } from "../annotate"
import { useEditor } from "../context"
import { usesCompactAnalysis } from "../arrangement"
import { useTagInteraction, tagKey } from "../tagInteraction"
import { LabelName } from "../LabelName"
import { TabHighlight } from "../delight/TabHighlight"
import { viewOnce } from "../view"
import { useReachedRound } from "./playhead"
import { ScrollList } from "./ScrollList"
import "./tag-analysis.css"

const SCOPES = ["current", "frames", "models"] as const
const NAMES: Record<TagScope, string> = { current: "Current frame", frames: "All frames", models: "All models" }

type OtherViews = { manifests: ViewManifest[]; pending: boolean }

function useOtherViews(enabled: boolean): OtherViews {
  const { manifest, registry } = useEditor()
  const [other, setOther] = useState<OtherViews>({ manifests: [], pending: false })
  useEffect(() => {
    if (!enabled || !registry) return
    const views = registry.views.filter((v) => v.V_Key !== manifest.view.V_Key && v.V_Key.startsWith(`${manifest.view.V_Place}.`))
    let live = true
    if (!views.length) {
      setOther({ manifests: [], pending: false })
      return
    }
    setOther((prior) => ({ ...prior, pending: true }))
    void Promise.allSettled(views.map((view) => viewOnce(`?v=${encodeURIComponent(view.V_Key)}`))).then((results) => {
      if (!live) return
      setOther({
        manifests: results.flatMap((result) => result.status === "fulfilled" && comparableRun(manifest, result.value.manifest) ? [result.value.manifest] : []),
        pending: false,
      })
    })
    return () => { live = false }
  }, [enabled, manifest, registry])
  return other
}

// The standalone current-frame list shares the desktop Data panel or fills a compact page.
export function TagAnalysis({ figuresOnly = false }: { figuresOnly?: boolean }) {
  const { manifest, registry, arrangement } = useEditor()
  const reviewed = manifest.view.V_ReviewedRounds ?? manifest.view.V_Rounds
  const pending = reviewed < manifest.view.V_Rounds
  const compact = figuresOnly || usesCompactAnalysis(arrangement)
  const labels = useLabels()
  const floor = useSetting("bbox.minConf")
  const highlight = useSetting("delight.tabHighlight")
  const reached = useReachedRound()
  const [chosenScope, setScope] = useState<TagScope>("current")
  const scope = compact ? "current" : chosenScope
  const [category, setCategory] = useState<string | null>(null)
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const aggregatePending = pending && scope !== "current"
  const other = useOtherViews(scope === "models" && !pending)
  const current = useMemo(() => tagDataset(manifest, labels, floor), [manifest, labels, floor])
  const datasets = useMemo(() => {
    if (scope !== "models") return [current]
    const orderOf = (data: TagDataset) => registry?.models.find((m) => m.M_Id === data.manifest.view.V_Model)?.M_Order ?? 0
    return [current, ...other.manifests.map((m) => tagDataset(m, m.statLabels, floor))].sort((a, b) => orderOf(a) - orderOf(b))
  }, [scope, current, other.manifests, floor, registry])
  const lineIds = useMemo(() => new Set(current.tags.filter((tag) => tag.total > 0).map((tag) => tagKey(tag.label.L_Id))), [current])
  const categoryData = useMemo(() => categoryFigures(datasets), [datasets])
  const selected = scope !== "current" && categoryData.some((row) => row.category.id === category) ? category : null
  const figureRound = scope === "current" ? reached : 0
  const figures = useMemo(() => aggregatePending || (scope === "current" && reached > reviewed)
    ? [] : tagFigures(datasets, scope, figureRound, selected), [datasets, scope, figureRound, selected, aggregatePending, reached, reviewed])
  const nameOf = (d: TagDataset) => registry?.models.find((m) => m.M_Id === d.manifest.view.V_Model)?.M_Label ?? d.manifest.view.V_Label
  const modelNames = datasets.map(nameOf)
  const changeScope = (next: unknown) => {
    if (SCOPES.includes(next as TagScope)) setScope(next as TagScope)
  }
  return (
    <section data-part="tag-analysis" data-compact={compact || undefined} aria-label="Tag analysis">
      {!compact && (
        <div data-part="screen" data-tag-visualization ref={setRoot}>
          <div data-kit="display">
            <div data-kit="display-bezel">
              <div data-kit="display-screen">
                <Tabs data-part="tag-tabs" value={scope} onValueChange={changeScope}>
                  <div data-part="screen-head">
                    <TabsList data-part="screen-tabs" aria-label="Tag scope">
                      {SCOPES.map((s) => <TabsTab key={s} value={s} data-part="screen-tab">{NAMES[s]}</TabsTab>)}
                    </TabsList>
                  </div>
                  {SCOPES.map((s) => (
                    <TabsPanel key={s} value={s} data-part="screen-panel" data-tab={s}>
                      {s === scope && (s === "current" ? (reviewed > 0
                        ? <CumulativeChart dataset={current} reached={reached} reviewed={reviewed} />
                        : <div data-part="tag-unavailable">No reviewed frames to chart yet.</div>)
                        : aggregatePending ? <div data-part="tag-unavailable" role="status">Available after tag review is complete.</div> : (
                        <>
                          <div data-part="tag-category-head">Categories</div>
                          {s === "models" && other.pending && <div data-part="tag-unavailable" role="status">Loading reviewed models…</div>}
                          <CategoryChart rows={categoryData} names={modelNames} models={s === "models"} selected={selected} onSelect={(id) => setCategory((old) => old === id ? null : id)} />
                        </>
                      ))}
                    </TabsPanel>
                  ))}
                </Tabs>
              </div>
            </div>
          </div>
          {highlight && <TabHighlight within={root} index={SCOPES.indexOf(scope)} />}
        </div>
      )}
      <div data-part="screen" data-tag-figures aria-label="Tag counts">
        <div data-kit="display">
          <div data-kit="display-bezel">
            <div data-kit="display-screen">
              {pending && <div data-part="tag-unavailable" role="status">{reviewed > 0 && reached <= reviewed ? `Legacy reviewed tags · frames 1–${reviewed}. New taxonomy pending.` : "Tag analysis pending · no reviewed detections for this frame."}</div>}
              {!aggregatePending && <TagFigures key={`${scope}:${selected ?? ""}`} figures={figures} scope={scope} lineIds={lineIds} chartControls={!compact} />}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function TagFigures({ figures, scope, lineIds, chartControls }: { figures: readonly TagFigure[]; scope: TagScope; lineIds: ReadonlySet<string>; chartControls: boolean }) {
  const { controller, state, focus } = useTagInteraction()
  const current = scope === "current"
  useEffect(() => () => controller.clear("figure"), [controller])
  return (
    <ScrollList part="tag-figures-scroll" end="fade" focusable>
      <dl data-part="readouts" data-count aria-label={`${NAMES[scope]} tag counts`}>
        {figures.map(({ label, count }) => {
          const id = tagKey(label.L_Id)
          const toggleable = chartControls && current && lineIds.has(id)
          const canFocus = chartControls && current ? toggleable : count > 0
          const hidden = toggleable && state.hidden.has(id)
          return (
            <div key={label.L_Id} data-part="readout" data-label={label.L_Id}
              data-tag-active={focus?.id === id || undefined} data-tag-muted={!!focus && focus.id !== id || undefined} data-tag-hidden={hidden || undefined}
              style={{ "--metric": label.L_Color } as CSSProperties}
              onPointerEnter={(event) => { if (canFocus && event.pointerType !== "touch") controller.preview("figure", id) }}
              onPointerLeave={() => controller.preview("figure", null)}
              onFocus={(event) => { if (canFocus && (event.target as HTMLElement).matches(":focus-visible")) controller.preview("figure", id) }} onBlur={() => controller.preview("figure", null)}>
              <dt>{toggleable ? <button type="button" data-part="tag-figure-toggle" aria-pressed={!hidden} onClick={() => controller.toggle(id)}><LabelName label={label} /></button> : <LabelName label={label} />}</dt>
              <dd><span data-part="readout-value">{count}</span></dd>
            </div>
          )
        })}
      </dl>
      {!figures.length && <div data-part="tag-empty">No reviewed tags</div>}
    </ScrollList>
  )
}

const W = 300
const H = 100
type LinePoint = { id: string; x: number }
function CumulativeChart({ dataset, reached, reviewed }: { dataset: TagDataset; reached: number; reviewed: number }) {
  const { player, timeline } = useEditor()
  const { controller, state, focus } = useTagInteraction()
  const track = useRef<HTMLSpanElement>(null)
  const total = reviewed
  const visibleTags = useMemo(() => dataset.tags.filter((tag) => !state.hidden.has(tagKey(tag.label.L_Id))), [dataset, state.hidden])
  const max = chartMaximum(visibleTags)
  const paths = useMemo(() => new Map(visibleTags.map((tag) => [tag.label.L_Id, cumulativePath(tag.cumulative, W, H, max)])), [visibleTags, max])
  const ranked = useMemo(() => chartRanks(visibleTags, reached), [visibleTags, reached])
  const [hover, setHover] = useState<LinePoint | null>(null)
  const [pinned, setPinned] = useState<LinePoint | null>(null)
  const tooltipId = useId()
  const active = focus?.source === "chart" ? (hover ?? pinned) : null
  const activeSeries = ranked.find(({ tag }) => tag.label.L_Id === active?.id)?.tag
  const activeLabel = activeSeries?.label
  const activeY = active && activeSeries ? cumulativeYAt(activeSeries.cumulative, active.x, max) : 0
  const preview = (point: LinePoint | null) => { setHover(point); controller.preview("chart", point?.id ?? null) }
  const pin = (point: LinePoint | null) => { setPinned(point); controller.pin("chart", point?.id ?? null) }
  useEffect(() => () => controller.clear("chart"), [controller])
  // A filtered line cannot remain pinned, even when the filter is changed below.
  useEffect(() => { if (pinned && state.hidden.has(pinned.id)) setPinned(null) }, [pinned, state.hidden])
  const pointAt = (event: MouseEvent<HTMLDivElement> | PointerEvent<HTMLDivElement>): LinePoint | null => {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left, y = event.clientY - rect.top
    const nearest = nearestTagLine(ranked.map(({ tag }) => tag), { width: rect.width, height: rect.height, max }, x, y)
    return nearest ? { id: nearest.label.L_Id, x: x / rect.width } : null
  }
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      preview(null)
      pin(null)
      return
    }
    if (!ranked.length || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return
    event.preventDefault()
    event.stopPropagation()
    const index = ranked.findIndex(({ tag }) => tag.label.L_Id === active?.id)
    const next = index < 0 ? (event.key === "ArrowDown" ? 0 : ranked.length - 1) : (index + (event.key === "ArrowDown" ? 1 : -1) + ranked.length) % ranked.length
    const tag = ranked[next]!.tag
    preview(null)
    pin({ id: tag.label.L_Id, x: Math.max(0, Math.min(reached, total) - 1) / Math.max(1, total - 1) })
  }
  useEffect(() => {
    const move = () => {
      if (!track.current) return
      const anchor = anchorAt(timeline, player.snapshot().at)
      track.current.style.visibility = anchor.round > total ? "hidden" : ""
      track.current.style.translate = `${Math.min(1, markerAt(anchor, total)) * 100}% 0`
    }
    move()
    return player.subscribe(move)
  }, [player, timeline, total])
  return (
    <div data-part="tag-cumulative">
      <div data-part="tag-chart-axis" aria-hidden>
        <span>{max}</span><span>{Math.round(max / 2)}</span><span>0</span>
      </div>
      <div data-part="chart" data-tag-chart role="group" tabIndex={0}
        aria-label="Accumulated box detections across frames. Hover or select a line to identify its tag, or use the up and down arrow keys."
        aria-describedby={activeLabel ? tooltipId : undefined}
        onPointerMove={(event) => { if (event.pointerType !== "touch") preview(pointAt(event)) }}
        onPointerLeave={() => preview(null)}
        onClick={(event) => {
          const point = pointAt(event)
          pin(pinned?.id === point?.id ? null : point)
          preview(null)
        }}
        onKeyDown={onKey}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
          {[0, H / 2, H].map((y) => <line key={y} x1="0" x2={W} y1={y} y2={y} data-part="tag-chart-grid" vectorEffect="non-scaling-stroke" />)}
          {ranked.toReversed().sort((a, b) => Number(tagKey(a.tag.label.L_Id) === focus?.id) - Number(tagKey(b.tag.label.L_Id) === focus?.id)).map(({ tag, opacity }) => (
            <path key={tag.label.L_Id} data-part="tag-line" data-label={tag.label.L_Id}
              data-tag-active={focus?.id === tagKey(tag.label.L_Id) || undefined} data-tag-muted={!!focus && focus.id !== tagKey(tag.label.L_Id) || undefined}
              d={paths.get(tag.label.L_Id)} stroke={tag.label.L_Color} strokeOpacity={opacity} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <span data-part="chart-track" ref={track}><span data-part="chart-playhead" /></span>
        {active && activeLabel && (
          <div id={tooltipId} role="tooltip" data-part="tag-chart-tooltip" data-side={active.x > .5 ? "left" : "right"} data-above={activeY > .5 || undefined}
            style={{ "--tag-x": `${active.x * 100}%`, "--tag-y": `${activeY * 100}%`, "--metric": activeLabel.L_Color } as CSSProperties}>
            <span data-part="tag-tooltip-color" aria-hidden />
            <span><LabelName label={activeLabel} /></span>
          </div>
        )}
      </div>
      <div data-part="tag-chart-frames" aria-hidden>
        <span data-current={reached === 1 || undefined}>1</span>{reached > 1 && reached < total && <span data-current style={{ left: `${(reached - 1) / Math.max(1, total - 1) * 100}%` }}>{reached}</span>}<span data-current={reached === total || undefined}>{total}</span>
      </div>
      <div data-part="tag-chart-footer">
        <span data-part="tag-chart-caption">Accumulated occurrences</span>
        {(state.hidden.size > 0 || state.pinned !== null) && (
          <button type="button" data-part="tag-chart-reset" onClick={() => { setHover(null); setPinned(null); controller.reset() }}>Reset</button>
        )}
      </div>
    </div>
  )
}

const CELLS = 26
function Battery({ value, max }: { value: number; max: number }) {
  const lit = Math.round(value / Math.max(1, max) * CELLS)
  return (
    <span data-part="tag-battery" aria-hidden>
      {Array.from({ length: CELLS }, (_, i) => <span key={i} data-lit={i < lit ? "" : undefined} />)}
    </span>
  )
}

function CategoryChart({ rows, names, models, selected, onSelect }: {
  rows: readonly CategoryFigure[]
  names: readonly string[]
  models: boolean
  selected: string | null
  onSelect: (id: string) => void
}) {
  // Common scale across all categories and, in the model scope, every
  // model lane. Exact counts remain at the end of their meters.
  const max = Math.max(1, ...rows.flatMap((row) => models ? row.counts : [row.total]))
  const viewport = useRef<HTMLDivElement>(null)
  // Preserve the selected category across aggregate scopes without hiding
  // the only on-screen indication of the active filter.
  useLayoutEffect(() => {
    const el = viewport.current
    const row = selected && el?.querySelector<HTMLElement>(`[data-category="${CSS.escape(selected)}"]`)
    if (!el || !row) return
    const bounds = el.getBoundingClientRect()
    const item = row.getBoundingClientRect()
    if (item.top < bounds.top) el.scrollTop += item.top - bounds.top
    else if (item.bottom > bounds.bottom) el.scrollTop += item.bottom - bounds.bottom
  }, [selected, models, rows])
  return (
    <ScrollList part="tag-categories" viewport={viewport} end="none">
      <div data-part="tag-category-list">
        {rows.map((row) => (
          <button key={row.category.id} type="button" data-part="tag-category" data-category={row.category.id} aria-pressed={selected === row.category.id} onClick={() => onSelect(row.category.id)}>
            <span data-part="tag-category-name"><span lang="zh-Hant-HK">{row.category.zh}</span><span lang="en">{row.category.en}</span></span>
            <span data-part="tag-category-total">{row.total}</span>
            {models ? (
              <span data-part="tag-model-meters">
                {row.counts.map((count, i) => (
                  <span data-part="tag-model-meter" key={names[i]}>
                    <Battery value={count} max={max} />
                    <span>{names[i] === "Nano Banana" ? "NB" : names[i] === "GPT Image" ? "GPT" : names[i]}</span>
                    <span>{count}</span>
                  </span>
                ))}
              </span>
            ) : <span data-part="tag-category-meter"><Battery value={row.total} max={max} /></span>}
          </button>
        ))}
      </div>
      {!rows.length && <div data-part="tag-empty">No reviewed categories</div>}
    </ScrollList>
  )
}

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { useView } from "@/app/view"
import { linePath } from "@/model/chart"
import { metricsOn } from "@/model/metrics"
import { runCredit, tagsAt } from "@/model/tags"
import { round, type MetricTab, type StatEvent, type StatLabel, type ViewManifest } from "@/model/types"
import { unreachable } from "@/model/unreachable"
import "./pages.css"

const TABS: { tab: MetricTab; title: string }[] = [
  { tab: "color", title: "COLOR" },
  { tab: "decay", title: "DECAY" },
  { tab: "contrast", title: "CONTRAST" },
  { tab: "hidden", title: "Hidden" },
]
const CURVE_W = 160
const CURVE_H = 28

const pad2 = (n: number) => String(n).padStart(2, "0")

function Name({ label }: { label: StatLabel }) {
  return (
    <>
      {label.L_NameHant && <span lang="zh-Hant-HK">{label.L_NameHant} </span>}
      {label.L_Name}
    </>
  )
}

// A review box has no score for its own label, so it shows the label and score it was proposed with, never a bare
// number beside the label the reviewer gave it.
function Score({ s, labels }: { s: StatEvent; labels: Map<string, StatLabel> }) {
  switch (s.S_Src) {
    case "gdino":
      return <>{s.S_Conf}</>
    case "review": {
      const from = labels.get(s.S_From!)?.L_Name ?? s.S_From
      return (
        <>
          relabelled from {from} ({from} {s.S_FromConf})
        </>
      )
    }
    case "hand":
      return <>hand</>
    default:
      return unreachable(s.S_Src)
  }
}

// Hand boxes first, then the detector's by score; a review box counts as the lowest the run kept, below them all.
function rank(s: StatEvent): number {
  switch (s.S_Src) {
    case "hand":
      return 2
    case "gdino":
      return s.S_Conf!
    case "review":
      return -1
    default:
      return unreachable(s.S_Src)
  }
}

function startRound(search: string, rounds: number): number {
  const r = Number(new URLSearchParams(search).get("r"))
  return Number.isInteger(r) && r >= 1 && r <= rounds ? r : 1
}

// /dev/analysis/: every value, tag and box the analyzer reads, frame by frame, exactly as committed.
export default function AnalysisPage() {
  const view = useView(location.search)
  if (view.status === "loading") return <main data-dev-page="analysis" aria-busy="true" />
  if (view.status === "error") {
    return (
      <main data-dev-page="analysis">
        <p role="alert">{view.error}</p>
      </main>
    )
  }
  return <Analysis manifest={view.view.manifest} />
}

function Analysis({ manifest }: { manifest: ViewManifest }) {
  const rounds = manifest.view.V_Rounds
  const [r, setR] = useState(() => startRound(location.search, rounds))
  const step = useCallback((by: number) => setR((at) => Math.min(rounds, Math.max(1, at + by))), [rounds])

  useEffect(() => {
    const url = new URL(location.href)
    url.searchParams.set("r", String(r))
    history.replaceState(history.state, "", url)
  }, [r])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === "ArrowLeft") step(-1)
      else if (e.key === "ArrowRight") step(1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [step])

  return (
    <main data-dev-page="analysis">
      <header>
        <h1>Analysis</h1>
        <p>
          {manifest.view.V_Label}: the stored values from <code>measures.json</code>, RAM++'s tags and the reviewed Grounding DINO boxes
          from <code>tags.json</code> and <code>stats.json</code>, on each frame. {runCredit(manifest.run)}.
        </p>
      </header>
      <nav data-part="stepper" aria-label="Frames">
        <button type="button" onClick={() => step(-1)} disabled={r === 1}>
          Previous frame
        </button>
        <input type="range" aria-label="Frame" min={1} max={rounds} value={r} onChange={(e) => setR(Number(e.target.value))} />
        <button type="button" onClick={() => step(1)} disabled={r === rounds}>
          Next frame
        </button>
        <output data-part="at" aria-live="polite">
          R{pad2(r)} of {rounds}
        </output>
      </nav>
      <div data-part="analysis">
        <FrameBoxes manifest={manifest} r={r} />
        <Labels manifest={manifest} r={r} />
        <Metrics manifest={manifest} r={r} />
        <Tags manifest={manifest} r={r} />
        <Run manifest={manifest} />
      </div>
    </main>
  )
}

function FrameBoxes({ manifest, r }: { manifest: ViewManifest; r: number }) {
  const [counts, setCounts] = useState(true)
  const [tags, setTags] = useState(true)
  const [chips, setChips] = useState(true)
  const labels = useMemo(() => new Map(manifest.statLabels.map((l) => [l.L_Id, l])), [manifest.statLabels])
  const frame = manifest.frames[r - 1]!
  const shown = (l: StatLabel | undefined) => !!l && (l.L_Kind === "count" ? counts : tags)
  const boxes = manifest.stats
    .filter((s): s is StatEvent & Required<Pick<StatEvent, "S_Box">> => s.S_At.round === r && !!s.S_Box && shown(labels.get(s.S_Label)))
    .toSorted((a, b) => rank(b) - rank(a))

  return (
    <section aria-labelledby="analysis-boxes">
      <h2 id="analysis-boxes">Boxes</h2>
      <figure data-part="frame" style={{ aspectRatio: `${frame.F_NatW} / ${frame.F_NatH}` }}>
        <img src={`/media/${frame.F_Src.mid}`} alt={frame.F_Alt ?? `Frame ${r}`} />
        <div data-part="frame-boxes" data-chips={chips || undefined} aria-hidden>
          {boxes.map((s, i) => {
            const l = labels.get(s.S_Label)!
            const b = s.S_Box
            const style = { left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%`, "--box": l.L_Color }
            return (
              <div key={i} data-part="box" data-label={l.L_Id} data-src={s.S_Src} style={style as CSSProperties}>
                <span data-part="chip">
                  <Name label={l} /> <Score s={s} labels={labels} />
                </span>
              </div>
            )
          })}
        </div>
      </figure>
      <fieldset>
        <legend>Show</legend>
        <label>
          <input type="checkbox" checked={counts} onChange={(e) => setCounts(e.target.checked)} /> Leo's labels
        </label>
        <label>
          <input type="checkbox" checked={tags} onChange={(e) => setTags(e.target.checked)} /> RAM++ tags
        </label>
        <label>
          <input type="checkbox" checked={chips} onChange={(e) => setChips(e.target.checked)} /> Names on boxes
        </label>
      </fieldset>
      <table data-part="box-rows">
        <caption>
          {boxes.length} boxes on R{pad2(r)}
        </caption>
        <thead>
          <tr>
            <th scope="col">Label</th>
            <th scope="col">Score</th>
            <th scope="col">x, y, w, h</th>
          </tr>
        </thead>
        <tbody>
          {boxes.map((s, i) => {
            const l = labels.get(s.S_Label)!
            return (
              <tr key={i} data-label={l.L_Id} data-src={s.S_Src}>
                <td>
                  <span data-part="swatch" style={{ background: l.L_Color }} /> <Name label={l} />
                </td>
                <td>
                  <Score s={s} labels={labels} />
                </td>
                <td>{[s.S_Box.x, s.S_Box.y, s.S_Box.w, s.S_Box.h].join(", ")}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

// Every one of Leo's labels with the phrase the run boxed, so a label with no boxes still shows, at 0.
function Labels({ manifest, r }: { manifest: ViewManifest; r: number }) {
  const rounds = manifest.view.V_Rounds
  const rows = useMemo(
    () =>
      manifest.statLabels
        .filter((l) => l.L_Kind === "count")
        .map((l) => {
          const own = manifest.stats.filter((s) => s.S_Label === l.L_Id)
          return { l, own, frames: new Set(own.map((s) => s.S_At.round)).size }
        }),
    [manifest.statLabels, manifest.stats],
  )
  return (
    <section aria-labelledby="analysis-labels">
      <h2 id="analysis-labels">Leo's labels</h2>
      <table data-part="label-rows">
        <caption>
          {rows.length} labels, each boxed in its own Grounding DINO pass on all {rounds} frames. Every box was proposed at{" "}
          {manifest.run?.D_BoxThr ?? "pending"} or above and kept by two review passes; a relabelled box keeps the label and score it was proposed
          with.
        </caption>
        <thead>
          <tr>
            <th scope="col">Label</th>
            <th scope="col">Phrase</th>
            <th scope="col">On R{pad2(r)}</th>
            <th scope="col">Frames</th>
            <th scope="col">Boxes</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ l, own, frames }) => (
            <tr key={l.L_Id} data-label={l.L_Id}>
              <td>
                <span data-part="swatch" style={{ background: l.L_Color }} /> <Name label={l} />
              </td>
              <td>
                <code>{manifest.run?.D_Prompts[l.L_Id]}</code>
              </td>
              <td>{own.filter((s) => s.S_At.round === r).length}</td>
              <td>
                {frames} of {rounds}
              </td>
              <td>{own.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function Metrics({ manifest, r }: { manifest: ViewManifest; r: number }) {
  const rounds = manifest.view.V_Rounds
  const x = rounds > 1 ? ((r - 1) / (rounds - 1)) * CURVE_W : 0
  return (
    <section aria-labelledby="analysis-metrics">
      <h2 id="analysis-metrics">Metrics</h2>
      {TABS.map(({ tab, title }) => {
        const specs = metricsOn(manifest.metrics, tab)
        if (!specs.length) return null
        return (
          <table key={tab} data-part="metric-rows" data-tab={tab}>
            <caption>{title}</caption>
            <thead>
              <tr>
                <th scope="col">Metric</th>
                <th scope="col">On R{pad2(r)}</th>
                <th scope="col">R01 to R{pad2(rounds)}</th>
              </tr>
            </thead>
            <tbody>
              {specs.map((s) => {
                const g = manifest.measures.find((m) => m.G_Id === s.G_Id)!
                return (
                  <tr key={s.G_Id} data-metric={s.G_Id}>
                    <th scope="row">
                      {s.G_Name}
                      {s.G_Alias && <span data-part="alias"> {s.G_Alias}</span>}
                      <code>{s.G_Id}</code>
                    </th>
                    <td>
                      <span data-part="value">{g.G_Values[r - 1]}</span>
                      {s.G_Unit === "bits" && " bits"}
                      {g.G_Fit && <span data-part="fit"> template {g.G_Fit[r - 1]}</span>}
                    </td>
                    <td>
                      <svg viewBox={`0 0 ${CURVE_W} ${CURVE_H}`} width={CURVE_W} height={CURVE_H} preserveAspectRatio="none" aria-hidden style={{ "--line": s.G_Color } as CSSProperties}>
                        <path d={linePath(g.G_Values, CURVE_W, CURVE_H)} />
                        <line x1={x} x2={x} y1={0} y2={CURVE_H} />
                      </svg>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )
      })}
    </section>
  )
}

function Tags({ manifest, r }: { manifest: ViewManifest; r: number }) {
  const labels = new Map(manifest.statLabels.map((l) => [l.L_Id, l]))
  const tags = tagsAt(manifest.frameTags, round(r))
  return (
    <section aria-labelledby="analysis-tags">
      <h2 id="analysis-tags">Tags</h2>
      <table data-part="tag-rows">
        <caption>
          {tags.length} RAM++ tags on R{pad2(r)}
        </caption>
        <thead>
          <tr>
            <th scope="col">Tag</th>
            <th scope="col">Score</th>
            <th scope="col">Boxes</th>
          </tr>
        </thead>
        <tbody>
          {tags.map((t) => {
            const l = labels.get(t.id)!
            const boxes = manifest.stats.filter((s) => s.S_Label === t.id && s.S_At.round === r).length
            return (
              <tr key={t.id} data-tag={t.id}>
                <td>
                  <span data-part="swatch" style={{ background: l.L_Color }} /> {l.L_Name}
                  {l.L_NameZh && <span lang="zh"> {l.L_NameZh}</span>}
                </td>
                <td>{t.score}</td>
                <td>{boxes}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

function Run({ manifest }: { manifest: ViewManifest }) {
  const { run } = manifest
  if (!run) return <section><h2>Run</h2><p>Tag analysis pending.</p></section>
  const rows: [string, string][] = [
    ["D_Tagger", run.D_Tagger],
    ["D_TagCode", run.D_TagCode],
    ["D_TagSize", String(run.D_TagSize)],
    ["D_TagTok", run.D_TagTok],
    ["D_Detector", run.D_Detector],
    ["D_BoxThr", String(run.D_BoxThr)],
    ["D_TextThr", String(run.D_TextThr)],
    ["D_NmsIou", String(run.D_NmsIou)],
    ["D_MaxArea", String(run.D_MaxArea)],
    ["D_Distract", JSON.stringify(run.D_Distract)],
    ["D_Prompts", Object.entries(run.D_Prompts).map(([k, v]) => `${k}: ${v}`).join(", ")],
    ["D_Libs", Object.entries(run.D_Libs).map(([k, v]) => `${k} ${v}`).join(", ")],
    ["D_Device", run.D_Device],
    ["D_At", run.D_At],
  ]
  return (
    <section aria-labelledby="analysis-run">
      <h2 id="analysis-run">Run</h2>
      <dl data-part="run">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

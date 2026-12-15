import { useId } from "react"
import { useAnnotations } from "@/app/annotate"
import { useEditor } from "@/app/context"
import { Button } from "@/kit/ui/button"
import type { ViewManifest } from "@/model/types"
import { countLabels, exportFileName, exportOf, removeDraft, withLabels, type Draft } from "./drafts"
import { LabelsFolder } from "./LabelsFolder"
import { save, SAVES_TO, saveStatus, useSaveStatus } from "./saves"
import { stale, useStaleDrafts } from "./session"

const SAVED_AT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })

const counts = (notes: number, labels: number) => `${notes} finding${notes === 1 ? "" : "s"} and ${labels} label${labels === 1 ? "" : "s"}`

// DV8: where Record's and the Labels folder's saves go, what the last one did, and on a preview the export that
// pnpm notes:import lands, with a draft from an earlier commit offered to keep or discard.
export function Annotations() {
  const { manifest } = useEditor()
  const live = useAnnotations()
  const status = useSaveStatus()
  const drafts = useStaleDrafts()
  const head = useId()
  const view = manifest.view.V_Key

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportOf(manifest, live))
      saveStatus.set({ ok: true, message: `Copied ${counts(live.notes.length, countLabels(live.statLabels).length)}.`, lines: [] })
    } catch (err) {
      saveStatus.set({ ok: false, message: `Copy failed: ${err instanceof Error ? err.message : String(err)}. Use Download instead.`, lines: [] })
    }
  }

  const download = () => {
    const name = exportFileName(view)
    const url = URL.createObjectURL(new Blob([exportOf(manifest, live)], { type: "application/json" }))
    Object.assign(document.createElement("a"), { href: url, download: name }).click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    saveStatus.set({ ok: true, message: `Downloaded ${name}. Land it with pnpm notes:import ${name}.`, lines: [] })
  }

  return (
    <section data-pane-annotations aria-labelledby={head}>
      <h3 id={head}>Findings and labels</h3>
      <p data-pane-hint>
        {SAVES_TO === "repo"
          ? `Saves rewrite content/${view}/notes.json and the label list in stats.json.`
          : "This preview cannot write the repo. Saves stay in this browser until you export them."}
      </p>
      {drafts.map((d) => (
        <StaleDraft key={d.key} draft={d} manifest={manifest} />
      ))}
      <div data-pane-actions>
        <Button onClick={() => void copy()}>Copy findings</Button>
        <Button onClick={download}>Download findings</Button>
      </div>
      <div role="status" data-pane-status data-tone={status && !status.ok ? "error" : undefined}>
        {status && (
          <>
            <p>{status.message}</p>
            {status.lines.length > 0 && (
              <ul>
                {status.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
      <LabelsFolder />
    </section>
  )
}

function StaleDraft({ draft, manifest }: { draft: Draft; manifest: ViewManifest }) {
  const settle = () => {
    removeDraft(draft.key)
    stale.set(stale.get().filter((d) => d.key !== draft.key))
  }
  const keep = async () => {
    const r = await save(manifest, () => ({ notes: draft.notes, statLabels: withLabels(manifest, draft.labels) }))
    if (r.ok) settle()
  }
  const savedAt = new Date(draft.savedAt)
  return (
    <div role="group" aria-label="A draft from an earlier commit" data-pane-stale>
      <p>
        The committed files changed after this browser's draft of {Number.isNaN(savedAt.getTime()) ? "an earlier visit" : SAVED_AT.format(savedAt)}. The draft has{" "}
        {counts(draft.notes.length, countLabels(draft.labels).length)}; the commit has {counts(manifest.notes.length, countLabels(manifest.statLabels).length)}.
      </p>
      <div data-pane-actions>
        <Button tone="primary" onClick={() => void keep()}>
          Keep the draft
        </Button>
        <Button onClick={settle}>Discard it</Button>
      </div>
    </div>
  )
}

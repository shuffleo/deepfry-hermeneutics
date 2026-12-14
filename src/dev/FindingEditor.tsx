import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react"
import { annotationsOf, setAnnotate, type Editing } from "@/app/annotate"
import { useInspector } from "@/app/analyzer/inspect"
import { useEditor } from "@/app/context"
import { Icon } from "@/app/icons/Icon"
import { bodyOf, editText, fieldKey, nextNoteId, oneLine, removeNote, saveNote } from "@/model/annotate"
import { formatAnchor } from "@/model/anchor"
import type { Area, Note } from "@/model/types"
import { AreaPicker } from "./AreaPicker"
import { save, type SaveResult } from "./saves"
import "./annotate.css"

type Phase = "open" | "saving" | "marking"

// How long Delete waits for its second press.
const CONFIRM_MS = 3000

// DV6, DV7: a finding open in the list, in the list's own type. Record's field takes one line: Enter saves and Esc
// cancels. Editing in place keeps the finding's paragraphs, and Shift+Enter adds one. Esc during a save cancels it:
// the files end as they were before the save.
export default function FindingEditor({ editing, note }: { editing: Editing; note?: Note }) {
  const { manifest } = useEditor()
  const inspector = useInspector()
  const mode = editing.mode
  const [text, setText] = useState(() => (note ? editText(note.N_Body) : ""))
  const [phase, setPhase] = useState<Phase>("open")
  const [result, setResult] = useState<SaveResult | null>(null)
  const [confirming, setConfirming] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const cancelled = useRef(false)
  const keysId = useId()
  const label = mode === "record" ? `New finding at ${formatAnchor(editing.at)}` : `Finding at ${formatAnchor(note!.N_At)}`

  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    el.focus({ preventScroll: true })
    el.setSelectionRange(el.value.length, el.value.length)
  }, [])

  // The field grows with its text, so a long finding wraps as the list shows it.
  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${el.scrollHeight}px`
  }, [text])

  // A reload or a link away asks first while the field holds words no file or draft has yet.
  const unsaved = phase === "saving" || bodyOf(text, mode) !== (note?.N_Body ?? "")
  useEffect(() => {
    if (!unsaved) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener("beforeunload", ask)
    return () => removeEventListener("beforeunload", ask)
  }, [unsaved])

  useEffect(() => {
    if (!confirming) return
    const t = setTimeout(() => setConfirming(false), CONFIRM_MS)
    return () => clearTimeout(t)
  }, [confirming])

  const close = () => setAnnotate({ editing: null })

  const run = async (change: (notes: Note[]) => Note[], after?: (notes: Note[]) => void) => {
    const before = annotationsOf(manifest).get().notes
    cancelled.current = false
    setPhase("saving")
    setResult(null)
    let next: Note[] = before
    const r = await save(manifest, (base) => ({ notes: (next = change(base.notes)) }))
    if (cancelled.current) return
    if (!r.ok) {
      setPhase("open")
      setResult(r)
      return
    }
    after?.(next)
  }

  const commit = () => {
    const body = bodyOf(text, mode)
    if (mode === "record") {
      if (!body) return close()
      const kind = manifest.noteKinds[0]!.K_Id
      return void run((notes) => saveNote(notes, { N_Id: nextNoteId(notes), N_At: editing.at, N_Kind: kind, N_Body: body }), close)
    }
    if (!body) return setResult({ ok: false, message: "A finding needs text.", lines: ["Delete removes it."] })
    if (body === note!.N_Body) return close()
    void run((notes) => saveNote(notes, { ...current(notes), N_Body: body }), close)
  }

  const current = (notes: Note[]) => notes.find((n) => n.N_Id === note!.N_Id) ?? note!

  const cancel = () => {
    if (phase === "saving") {
      cancelled.current = true
      const before = annotationsOf(manifest).get().notes
      void save(manifest, () => ({ notes: before }))
    }
    close()
  }

  const remove = () => {
    if (!confirming) return setConfirming(true)
    void run((notes) => removeNote(notes, note!.N_Id), close)
  }

  const saveArea = (area: Area | undefined) =>
    run(
      (notes) => {
        const { N_Area: _, ...rest } = current(notes)
        return saveNote(notes, area ? { ...rest, N_Area: area } : rest)
      },
      (notes) => {
        setPhase("open")
        const saved = notes.find((n) => n.N_Id === note!.N_Id)
        if (saved?.N_Area) inspector.tapNote(saved)
        else inspector.escape()
        field.current?.focus({ preventScroll: true })
      },
    )

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const key = fieldKey(mode, { key: e.key, shiftKey: e.shiftKey, isComposing: e.nativeEvent.isComposing || e.keyCode === 229 })
    if (key === "save" || key === "cancel") e.preventDefault()
    if (key === "save" && phase === "open") commit()
    if (key === "cancel") cancel()
  }

  const onChange = (e: ChangeEvent<HTMLTextAreaElement>) => setText(mode === "record" ? oneLine(e.target.value) : e.target.value)
  const area = note && current(annotationsOf(manifest).get().notes).N_Area

  return (
    <div data-part="finding-editor" data-mode={mode} data-phase={phase}>
      <textarea
        ref={field}
        data-part="finding-field"
        name="finding"
        autoComplete="off"
        aria-label={label}
        aria-describedby={keysId}
        rows={1}
        value={text}
        enterKeyHint={mode === "record" ? "done" : "enter"}
        spellCheck
        readOnly={phase === "saving"}
        onChange={onChange}
        onKeyDown={onKeyDown}
      />
      <p id={keysId} data-part="finding-keys">
        {mode === "record" ? "Enter saves, Esc cancels" : "Enter saves, Shift+Enter adds a paragraph, Esc cancels"}
      </p>
      <div data-part="finding-tools" role="toolbar" aria-label={`${label}: tools`}>
        {mode === "edit" && (
          <>
            <button type="button" data-part="finding-tool" aria-label="Mark area" aria-pressed={phase === "marking"} disabled={phase === "saving"} onClick={() => setPhase(phase === "marking" ? "open" : "marking")}>
              <Icon name="filter_center_focus" />
            </button>
            <button
              type="button"
              data-part="finding-tool"
              data-danger=""
              data-confirming={confirming ? "" : undefined}
              aria-label={confirming ? "Delete: press again to confirm" : "Delete finding"}
              disabled={phase === "saving"}
              onClick={remove}
            >
              <Icon name="delete" />
            </button>
          </>
        )}
        <span data-part="finding-tools-gap" />
        <button type="button" data-part="finding-tool" aria-label="Cancel" aria-keyshortcuts="Escape" onClick={cancel}>
          <Icon name="close" />
        </button>
        <button type="button" data-part="finding-tool" aria-label="Save" aria-keyshortcuts="Enter" disabled={phase !== "open"} onClick={commit}>
          <Icon name="check" />
        </button>
      </div>
      {phase === "marking" && note && <AreaPicker area={area} onDone={(a) => void saveArea(a)} onClear={() => void saveArea(undefined)} onEnd={() => setPhase("open")} />}
      <div role="status" data-part="finding-status">
        {phase === "saving" && <p>Saving…</p>}
        {confirming && <p>Press Delete again to delete this finding.</p>}
        {result && !result.ok && (
          <>
            <p>{result.message}</p>
            <ul>
              {result.lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}

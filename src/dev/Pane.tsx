import { useEffect, useRef, useState, type ReactNode } from "react"
import * as Essentials from "@tweakpane/plugin-essentials"
import { CubicBezier, type CubicBezierApi } from "@tweakpane/plugin-essentials"
import { Pane as Tweakpane, type FolderApi } from "tweakpane"
import { Drawer, DrawerClose, DrawerContent, DrawerTitle } from "@ui-sdk/react/drawer"
import { Icon } from "@/app/icons/Icon"
import { Button } from "@/kit/ui/button"
import { unreachable } from "@/model/unreachable"
import { diffSettings, exportFileName, exportSettings, formatChange, parseSettingsText, sameValue, type Change } from "@/settings/file"
import { registry, SETTING_KEYS, type SettingKey, type Settings } from "@/settings/registry"
import { GROUPS, paneLabel, type Entry } from "@/settings/spec"
import { settingsStore, type SettingsStore } from "@/settings/store"
import { WIRED } from "@/settings/wired"
import { ACTIONS } from "./actions"
import { Annotations } from "./Annotations"
import { DEV_ROUTES } from "./routes"
import "./pane.css"

type Status = { message: string; lines?: string[] }

// Survives the drawer unmounting its content on phones.
const openFolders = new Set<string>()

type Shell = { open: boolean; onClose: () => void }

// DV4: a side pane that slides in over the page from the right edge in the split arrangement, and a bottom sheet in
// the sheet arrangement, as Figma's DEV annotation asks. The key opens and closes it with Stats.js.
export default function Pane({ open, sheet, onClose }: Shell & { sheet: boolean }) {
  return sheet ? <SheetPane open={open} onClose={onClose} /> : <SidePane open={open} onClose={onClose} />
}

function SidePane({ open }: Shell) {
  return (
    <aside id="hk-pane" data-dev="pane" data-side="right" data-open={open ? "" : undefined} aria-label="Settings" inert={!open}>
      <header data-pane-head>
        <h2>Settings</h2>
      </header>
      <PaneBody />
    </aside>
  )
}

function SheetPane({ open, onClose }: Shell) {
  return (
    <Drawer open={open} onOpenChange={(next) => !next && onClose()} driver="pointer" modal={false}>
      <DrawerContent data-dev="pane" data-side="bottom" initialFocus="content">
        <header data-pane-head>
          <DrawerTitle>Settings</DrawerTitle>
          <DrawerClose data-kit="button" data-size="icon" aria-label="Hide settings">
            <Icon name="expand_more" />
          </DrawerClose>
        </header>
        <PaneBody />
      </DrawerContent>
    </Drawer>
  )
}

function PaneBody() {
  const store = settingsStore()
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  useTweakpane(host, store)

  const [status, setStatus] = useState<Status | null>(null)
  const [importing, setImporting] = useState(false)
  const [text, setText] = useState("")
  const [errors, setErrors] = useState<string[]>([])
  const file = useRef<HTMLInputElement>(null)

  const exportText = () => `${JSON.stringify(exportSettings({ ...store.get() }), null, 2)}\n`
  const report = (message: string, changes: Change[]) =>
    setStatus({ message: changes.length ? message : "Nothing changed.", lines: changes.map(formatChange) })

  const apply = (input: string) => {
    const parsed = parseSettingsText(input)
    if (!parsed.ok) {
      setErrors(parsed.errors)
      return
    }
    const before = store.get()
    store.setMany(parsed.values)
    const changes = diffSettings(before, store.get())
    report(`Imported ${count(changes.length, "change")}.`, changes)
    setErrors([])
    setText("")
    setImporting(false)
  }

  const actions: { label: string; run: () => void | Promise<void> }[] = [
    {
      label: "Copy",
      run: async () => {
        try {
          await navigator.clipboard.writeText(exportText())
          setStatus({ message: "Copied the settings file." })
        } catch (err) {
          setStatus({ message: `Copy failed: ${err instanceof Error ? err.message : String(err)}. Use Download instead.` })
        }
      },
    },
    {
      label: "Download",
      run: () => {
        const name = exportFileName()
        const url = URL.createObjectURL(new Blob([exportText()], { type: "application/json" }))
        Object.assign(document.createElement("a"), { href: url, download: name }).click()
        setTimeout(() => URL.revokeObjectURL(url), 10_000)
        setStatus({ message: `Downloaded ${name}.` })
      },
    },
    { label: "Import", run: () => setImporting((v) => !v) },
    {
      label: "Reset",
      run: () => {
        const before = store.get()
        store.reset()
        const changes = diffSettings(before, store.get())
        report(`Reset ${count(changes.length, "value")} to the defaults.`, changes)
      },
    },
  ]
  if (import.meta.env.DEV) {
    actions.push({
      label: "Save as defaults",
      run: async () => {
        const res = await fetch(DEV_ROUTES.settingsDefaults, { method: "POST", headers: { "content-type": "application/json" }, body: exportText() })
        const out = (await res.json()) as { ok: true; changes: string[] } | { ok: false; errors: string[] }
        setStatus(
          out.ok
            ? { message: out.changes.length ? `Saved ${count(out.changes.length, "change")} to src/settings/defaults.json.` : "src/settings/defaults.json already matches.", lines: out.changes }
            : { message: "Not saved.", lines: out.errors },
        )
      },
    })
  }

  return (
    <div data-pane-body>
      <Annotations />
      <p data-pane-hint>Greyed rows are registered; the PR that builds each one makes it live.</p>
      <div data-pane-actions>
        {actions.map((a) => (
          <Button key={a.label} aria-expanded={a.label === "Import" ? importing : undefined} onClick={() => void a.run()}>
            {a.label}
          </Button>
        ))}
      </div>
      {importing && (
        <div data-pane-import>
          <textarea aria-label="Settings file" placeholder="Paste a settings file" value={text} onChange={(e) => setText(e.target.value)} rows={5} spellCheck={false} />
          <div data-pane-actions>
            <Button tone="primary" onClick={() => apply(text)}>
              Apply
            </Button>
            <Button onClick={() => file.current?.click()}>Choose a file</Button>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              aria-label="Choose a file"
              hidden
              onChange={async (e) => {
                const chosen = e.target.files?.[0]
                e.target.value = ""
                if (!chosen) return
                const content = await chosen.text()
                setText(content)
                apply(content)
              }}
            />
          </div>
          {errors.length > 0 && (
            <div role="alert" data-pane-errors>
              <p>{count(errors.length, "problem")}; nothing was imported.</p>
              <ul>
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <div role="status" data-pane-status>
        {status && <StatusLines status={status} />}
      </div>
      <div ref={setHost} data-pane-tweakpane />
    </div>
  )
}

function StatusLines({ status }: { status: Status }): ReactNode {
  return (
    <>
      <p>{status.message}</p>
      {status.lines && status.lines.length > 0 && (
        <ul>
          {status.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
    </>
  )
}

// One collapsed folder per group in register order, with every row; rows no PR has wired yet are disabled.
function useTweakpane(host: HTMLElement | null, store: SettingsStore) {
  useEffect(() => {
    if (!host) return
    const pane = new Tweakpane({ container: host })
    pane.registerPlugin(Essentials)
    const params: Record<string, unknown> = { ...store.get() }
    const eases = new Map<SettingKey, CubicBezierApi>()
    const folders = new Map<string, FolderApi>()
    const folder = (id: string, parent: FolderApi | Tweakpane, title: string) => {
      let f = folders.get(id)
      if (!f) {
        f = parent.addFolder({ title, expanded: openFolders.has(id) })
        f.on("fold", (ev) => (ev.expanded ? openFolders.add(id) : openFolders.delete(id)))
        folders.set(id, f)
      }
      return f
    }
    for (const g of GROUPS) folder(g.title, pane, g.title)
    for (const a of ACTIONS) folder(a.group, pane, a.group).addButton({ title: a.title }).on("click", a.run)

    const commit = (key: SettingKey, value: unknown) => {
      if (!sameValue(store.get()[key], value)) store.setMany({ [key]: value } as Partial<Settings>)
    }

    for (const key of SETTING_KEYS) {
      const e: Entry = registry[key]
      const parent = e.sub ? folder(`${e.group}/${e.sub}`, folder(e.group, pane, e.group), e.sub) : folder(e.group, pane, e.group)
      const disabled = !WIRED.has(key)
      const label = paneLabel(e)
      switch (e.kind) {
        case "number":
          parent
            .addBinding(params, key, { label: e.unit ? `${label} (${e.unit})` : label, min: e.min, max: e.max, step: e.step, disabled })
            .on("change", (ev) => commit(key, ev.value))
          break
        case "boolean":
        case "color":
          parent.addBinding(params, key, { label, disabled }).on("change", (ev) => commit(key, ev.value))
          break
        case "option":
          parent
            .addBinding(params, key, { label, disabled, options: Object.fromEntries(e.options.map((o) => [o, o])) })
            .on("change", (ev) => commit(key, ev.value))
          break
        case "ease": {
          const api = parent.addBlade({ view: "cubicbezier", value: [...(params[key] as number[])], label, picker: "inline", expanded: false, disabled }) as CubicBezierApi
          api.on("change", (ev) => commit(key, ev.value.toObject()))
          eases.set(key, api)
          break
        }
        case "readonly":
          parent.addBinding(params, key, { label, readonly: true })
          break
        default:
          unreachable(e)
      }
    }

    const stop = store.subscribe(() => {
      const next = store.get()
      Object.assign(params, next)
      for (const [key, api] of eases) {
        const v = next[key] as unknown as [number, number, number, number]
        if (!sameValue(api.value.toObject(), v)) api.value = new CubicBezier(...v)
      }
      pane.refresh()
    })
    return () => {
      stop()
      pane.dispose()
    }
  }, [host, store])
}

function count(n: number, noun: string) {
  return `${n} ${noun}${n === 1 ? "" : "s"}`
}

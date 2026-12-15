import { useEffect, useRef, useState } from "react"
import * as Essentials from "@tweakpane/plugin-essentials"
import { CubicBezier, type CubicBezierApi } from "@tweakpane/plugin-essentials"
import { Pane as Tweakpane } from "tweakpane"
import { Icon } from "@/app/icons/Icon"
import { Button } from "@/kit/ui/button"
import { unreachable } from "@/model/unreachable"
import { sameValue } from "@/settings/file"
import { paneLabel } from "@/settings/spec"
import { settingsStore } from "@/settings/store"
import "@/dev/pane.css"
import { DEMO_KEYS, DEMO_ROWS, type DemoKey, type DemoSettings, type DemoStore } from "./settings"
import { demoStore } from "./store"

// TL7: the demo's rows in a pane of their own, under ?devmode=true on /demo/ only. It takes the side the analyzer's
// pane doesn't, so the two never read as one; the analyzer's pane keeps the register's rows, play.frameMs and
// image.fadeMs among them.
export default function DemoPane() {
  const [side] = useState(() => (settingsStore().get()["dev.paneSide"] === "right" ? "left" : "right"))
  const [open, setOpen] = useState(() => settingsStore().get()["dev.paneOpen"])
  const aside = useRef<HTMLElement>(null)
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const store = demoStore()
  useDemoTweakpane(host, store)

  useEffect(() => {
    const root = aside.current?.closest('[data-skin="hardware"]')
    if (!open || !root) return
    root.setAttribute("data-demo-pane", side)
    return () => root.removeAttribute("data-demo-pane")
  }, [open, side])

  const [hide, show] = side === "right" ? (["chevron_right", "chevron_left"] as const) : (["chevron_left", "chevron_right"] as const)
  return (
    <>
      <aside ref={aside} id="hk-demo-pane" data-dev="pane" data-side={side} aria-label="Demo settings" hidden={!open}>
        <header data-pane-head>
          <h2>Demo settings</h2>
          <Button aria-label="Hide demo settings" aria-expanded aria-controls="hk-demo-pane" data-size="icon" onClick={() => setOpen(false)}>
            <Icon name={hide} />
          </Button>
        </header>
        <div data-pane-body>
          <div data-pane-actions>
            <Button onClick={() => store.reset()}>Reset</Button>
          </div>
          <div ref={setHost} data-pane-tweakpane />
        </div>
      </aside>
      {!open && (
        <Button data-dev="pane-tab" data-side={side} data-size="icon" aria-label="Show demo settings" aria-expanded={false} aria-controls="hk-demo-pane" onClick={() => setOpen(true)}>
          <Icon name={show} />
        </Button>
      )}
    </>
  )
}

function useDemoTweakpane(host: HTMLElement | null, store: DemoStore) {
  useEffect(() => {
    if (!host) return
    const pane = new Tweakpane({ container: host })
    pane.registerPlugin(Essentials)
    const params: Record<string, unknown> = { ...store.get() }
    const eases = new Map<DemoKey, CubicBezierApi>()
    const commit = (key: DemoKey, value: unknown) => {
      if (!sameValue(store.get()[key], value)) store.setMany({ [key]: value } as Partial<DemoSettings>)
    }
    for (const key of DEMO_KEYS) {
      const e = DEMO_ROWS[key]
      const label = paneLabel(e)
      switch (e.kind) {
        case "number":
          pane.addBinding(params, key, { label: e.unit ? `${label} (${e.unit})` : label, min: e.min, max: e.max, step: e.step }).on("change", (ev) => commit(key, ev.value))
          break
        case "boolean":
        case "color":
          pane.addBinding(params, key, { label }).on("change", (ev) => commit(key, ev.value))
          break
        case "option":
          pane.addBinding(params, key, { label, options: Object.fromEntries(e.options.map((o) => [o, o])) }).on("change", (ev) => commit(key, ev.value))
          break
        case "ease": {
          const api = pane.addBlade({ view: "cubicbezier", value: [...(params[key] as number[])], label, picker: "inline", expanded: false }) as CubicBezierApi
          api.on("change", (ev) => commit(key, ev.value.toObject()))
          eases.set(key, api)
          break
        }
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

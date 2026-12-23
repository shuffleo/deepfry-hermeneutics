import { useEffect, useState } from "react"
import { parseManifest, parseRegistry } from "@/model/schema"
import type { Registry, ViewManifest } from "@/model/types"

export type LoadedView = { registry: Registry; manifest: ViewManifest }

// registry.json is served no-cache, so a deploy's new views show at once; manifests have hashed names.
export async function loadView(search: string): Promise<LoadedView> {
  const res = await fetch("/media/registry.json", { cache: "no-cache" })
  if (!res.ok) throw new Error(`/media/registry.json: HTTP ${res.status}`)
  const registry = parseRegistry(await res.json())
  const wanted = new URLSearchParams(search).get("v")
  const entry = registry.views.find((v) => v.V_Key === wanted) ?? registry.views[0]
  if (!entry) throw new Error("/media/registry.json lists no views")
  const m = await fetch(`/media/${entry.V_Manifest}`)
  if (!m.ok) throw new Error(`/media/${entry.V_Manifest}: HTTP ${m.status}`)
  return { registry, manifest: parseManifest(await m.json()) }
}

const loads = new Map<string, Promise<LoadedView>>()
const loaded = new Map<string, LoadedView>()
const keyOf = (search: string) => new URLSearchParams(search).get("v") ?? ""

// One load per view for the page, started with its first render, so the intro and the editor share it and the
// editor's chunk never waits on it in series. A failed load is forgotten so the next caller retries.
export function viewOnce(search: string): Promise<LoadedView> {
  const key = keyOf(search)
  let load = loads.get(key)
  if (!load) {
    load = loadView(search).then(
      (view) => {
        loaded.set(key, view)
        return view
      },
      (e: unknown) => {
        loads.delete(key)
        throw e
      },
    )
    loads.set(key, load)
  }
  return load
}

export type ViewState = { status: "loading" } | { status: "ready"; view: LoadedView } | { status: "error"; error: string }

export function useView(search: string): ViewState {
  const [state, setState] = useState<ViewState>(() => {
    const view = loaded.get(keyOf(search))
    return view ? { status: "ready", view } : { status: "loading" }
  })
  useEffect(() => {
    let live = true
    viewOnce(search).then(
      (view) => live && setState((s) => (s.status === "ready" && s.view === view ? s : { status: "ready", view })),
      (e: unknown) => live && setState({ status: "error", error: e instanceof Error ? e.message : String(e) }),
    )
    return () => {
      live = false
    }
  }, [search])
  return state
}

// Network-only warmup: no decoded bitmaps retained. Throttle to two requests
// and honour Save-Data; the mounted media store takes over as the intro ends.
export function warmPlayback(manifest: ViewManifest): () => void {
  const controller = new AbortController()
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (connection?.saveData) return () => controller.abort()
  const urls = [...new Set(manifest.frames.map((f) => `/media/${f.F_Src.mid}`))]
  let i = 0
  const worker = async () => {
    while (!controller.signal.aborted && i < urls.length) {
      const url = urls[i++]!
      try {
        const response = await fetch(url, { signal: controller.signal, cache: "force-cache", priority: "low" } as RequestInit)
        if (response.ok) await response.blob()
      } catch { /* A failed warmup never prevents opening the editor. */ }
    }
  }
  void worker()
  void worker()
  return () => controller.abort()
}

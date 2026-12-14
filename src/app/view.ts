import { useEffect, useState } from "react"
import { parseManifest, parseRegistry } from "@/model/schema"
import type { Registry, ViewManifest } from "@/model/types"

export type LoadedView = { registry: Registry; manifest: ViewManifest }

// registry.json is served no-cache, so a deploy's new views show at once; manifests have hashed names.
export async function loadView(search: string, signal?: AbortSignal): Promise<LoadedView> {
  const res = await fetch("/media/registry.json", { cache: "no-cache", signal })
  if (!res.ok) throw new Error(`/media/registry.json: HTTP ${res.status}`)
  const registry = parseRegistry(await res.json())
  const wanted = new URLSearchParams(search).get("v")
  const entry = registry.views.find((v) => v.V_Key === wanted) ?? registry.views[0]
  if (!entry) throw new Error("/media/registry.json lists no views")
  const m = await fetch(`/media/${entry.V_Manifest}`, { signal })
  if (!m.ok) throw new Error(`/media/${entry.V_Manifest}: HTTP ${m.status}`)
  return { registry, manifest: parseManifest(await m.json()) }
}

export type ViewState = { status: "loading" } | { status: "ready"; view: LoadedView } | { status: "error"; error: string }

export function useView(search: string): ViewState {
  const [state, setState] = useState<ViewState>({ status: "loading" })
  useEffect(() => {
    const ctrl = new AbortController()
    loadView(search, ctrl.signal).then(
      (view) => setState({ status: "ready", view }),
      (e: unknown) => {
        if (!ctrl.signal.aborted) setState({ status: "error", error: e instanceof Error ? e.message : String(e) })
      },
    )
    return () => ctrl.abort()
  }, [search])
  return state
}

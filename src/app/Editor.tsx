import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from "react"
import { createPlayer } from "@/engine/engine"
import type { Player } from "@/engine/player"
import { decodePoster, prepareSwitchPoster, posterOf } from "@/engine/poster"
import { Hardware } from "@/kit/ui/hardware"
import type { Registry, ViewKey, ViewManifest } from "@/model/types"
import { unreachable } from "@/model/unreachable"
import { STAGE_ASPECT } from "@/model/geometry"
import { settingsStore, useSettings } from "@/settings/store"
import "@/styles/layout.css"
import { Analyzer } from "./analyzer/Analyzer"
import { useArrangement } from "./arrangement"
import { Editor as EditorContext, type SourceTransition } from "./context"
import { Keymap } from "./keymap"
import { useView, viewOnce, type LoadedView } from "./view"

// How long the editor waits on the stage's poster before it shows anyway.
const POSTER_WAIT_MS = 1000

// The editor shows once the stage's poster has decoded, so its first paint has the picture on the stage, not the
// screen's black.
function usePosterReady(manifest: ViewManifest | null, player: Player | null) {
  const poster = manifest && player ? posterOf(manifest, player.timeline(), player.snapshot().at) : null
  const [decoded, setDecoded] = useState<string | null>(null)
  useEffect(() => {
    if (!poster) return
    let live = true
    void decodePoster(poster, POSTER_WAIT_MS).then(() => live && setDecoded(poster))
    return () => {
      live = false
    }
  }, [poster])
  return poster === undefined || decoded === poster
}

// `onReady` fires once the editor shows its stage or its error, for the intro to hand over to it. While `covered`, the
// intro's auto rounds or outro are over it: it lays out for the outro to land on, but takes no input and no keys.
export default function Editor({ onReady, covered = false }: { onReady?: () => void; covered?: boolean }) {
  const [initialSearch] = useState(location.search)
  const initial = useView(initialSearch)
  const [switched, setSwitched] = useState<LoadedView | null>(null)
  const view = switched ? { status: "ready" as const, view: switched } : initial
  const request = useRef(0)
  const [sourceTransition, setSourceTransition] = useState<SourceTransition | null>(null)
  const manifest = view.status === "ready" ? view.view.manifest : null
  const player = useMemo(() => manifest && createPlayer(manifest), [manifest])
  // Only the initial editor mount waits for its poster. Committed model
  // switches must never return to the startup shell.
  const posterReady = usePosterReady(switched ? null : manifest, switched ? null : player)
  // Keep the existing hardware, slider and stage on screen while loading the new model.
  // Decode its first stage image before committing the view, not a page navigation.
  const current = useRef(player)
  current.current = player
  const currentManifest = useRef(manifest)
  currentManifest.current = manifest
  const onStageReady = useCallback((token: number) => {
    setSourceTransition((active) => active?.token === token ? null : active)
  }, [])
  const select = useCallback(async (search: string, push: boolean) => {
    const token = ++request.current
    current.current?.send({ type: "PAUSE" })
    // While a cold request is loading, leave the outgoing image visible.
    // An interrupted attack can recover; a committed handoff can finish.
    setSourceTransition(active => active?.target ? active : null)
    try {
      const next = await viewOnce(search)
      if (request.current !== token) return
      // A rapid return to the visible model cancels the pending switch.
      if (next.manifest.view.V_Key === currentManifest.current?.view.V_Key) {
        onStageReady(token)
        return
      }
      const src = next.manifest.frames[0]?.F_Src.mid
      if (!src) throw new Error("Missing new source image")
      await prepareSwitchPoster(`/media/${src}`)
      if (request.current !== token) return
      // Only attack once the new image is decoded. Give the frozen outgoing
      // picture a pair of paints before swapping renderers, even with VCR off.
      setSourceTransition({ token })
      const settings = settingsStore().get()
      const minimum = settings["vcr.enabled"] ? settings["vcr.attackMs"] + 70 : 34
      await Promise.all([
        new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
        new Promise<void>(resolve => setTimeout(resolve, minimum)),
      ])
      if (request.current !== token) return
      current.current?.send({ type: "PAUSE" })
      if (push) history.pushState(null, "", `${location.pathname}${search}${location.hash}`)
      setSourceTransition({ token, target: next.manifest.view.V_Key })
      setSwitched(next)
    } catch (error) {
      if (request.current !== token) return
      onStageReady(token)
      throw error
    }
  }, [onStageReady])
  const switchView = useCallback((key: ViewKey) => {
    const url = new URL(location.href)
    url.searchParams.set("v", key)
    url.searchParams.set("intro", "skip")
    return select(url.search, true)
  }, [select])
  useEffect(() => {
    const back = () => { void select(location.search, false).catch(console.error) }
    window.addEventListener("popstate", back)
    return () => window.removeEventListener("popstate", back)
  }, [select])
  const shown = view.status === "error" || (view.status === "ready" && (posterReady || !!switched))
  // Warm just the other models' first stage-quality posters once the
  // editor is visible; avoid competing with initial loading or Save-Data.
  const registry = initial.status === "ready" ? initial.view.registry : null
  const firstKey = initial.status === "ready" ? initial.view.manifest.view.V_Key : null
  useEffect(() => {
    if (!registry || !firstKey || covered || !shown) return
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (connection?.saveData) return
    let live = true
    const timer = window.setTimeout(async () => {
      for (const entry of registry.views) {
        if (!live || entry.V_Key === firstKey) continue
        try {
          const next = await viewOnce(`?v=${encodeURIComponent(entry.V_Key)}`)
          const src = next.manifest.frames[0]?.F_Src.mid
          if (live && src) await prepareSwitchPoster(`/media/${src}`)
        } catch { /* The actual switch retries a failed warmup. */ }
      }
    }, 500)
    return () => { live = false; window.clearTimeout(timer) }
  }, [registry, firstKey, covered, shown])
  useEffect(() => {
    if (shown) onReady?.()
  }, [shown, onReady])
  switch (view.status) {
    case "loading":
      return <Shell covered={covered} />
    case "error":
      return (
        <Shell covered={covered}>
          <p role="alert">{view.error}</p>
        </Shell>
      )
    case "ready":
      return (posterReady || switched) ? (
        <EditorView manifest={view.view.manifest} registry={view.view.registry} player={player!} covered={covered} switchView={switchView} sourceTransition={sourceTransition} onStageReady={onStageReady} />
      ) : (
        <Shell covered={covered} />
      )
    default:
      return unreachable(view)
  }
}

export function EditorView({ manifest, player, covered = false, registry, switchView, sourceTransition, onStageReady }: { manifest: ViewManifest; player: Player; covered?: boolean; registry?: Registry; switchView?: (key: ViewKey) => Promise<void>; sourceTransition?: SourceTransition | null; onStageReady?: (token: number) => void }) {
  const root = useRef<HTMLDivElement>(null)
  const arrangement = useArrangement(root)
  // TR7: the player rebuilds the timeline when play.frameMs changes, keeping the playhead on its frame.
  const timeline = useSyncExternalStore(player.subscribe, player.timeline)
  const context = useMemo(() => ({ manifest, timeline, player, arrangement, registry, switchView, sourceTransition, onStageReady }), [manifest, timeline, player, arrangement, registry, switchView, sourceTransition, onStageReady])
  const { V_Key } = manifest.view
  return (
    <Shell
      root={root}
      covered={covered}
      data-view={V_Key}
      data-layout={arrangement.layout}
      data-device={arrangement.device}
      data-pointer={arrangement.pointer}
      data-chart={arrangement.chart ? "" : undefined}
      style={{ "--ar-w": STAGE_ASPECT.w, "--ar-h": STAGE_ASPECT.h } as CSSProperties}
    >
      <EditorContext value={context}>
        <Analyzer />
        {!covered && <Keymap />}
      </EditorContext>
    </Shell>
  )
}

type ShellProps = { root?: RefObject<HTMLDivElement | null>; covered?: boolean; children?: ReactNode; style?: CSSProperties } & Record<`data-${string}`, string>

// The one Hardware root, keyed by LK2's color, which also tints the browser chrome (LK9) once nothing covers it.
export function Shell({ root, covered = false, children, style, ...data }: ShellProps) {
  const s = useSettings()
  const fallback = useRef<HTMLDivElement>(null)
  const ref = root ?? fallback
  useBrowserChrome(ref, !covered)
  return (
    <Hardware
      ref={ref}
      data-kit="sheet"
      data-part="editor"
      keyColor={{ l: s["look.keyL"], c: s["look.keyC"], h: s["look.keyH"] }}
      style={{ ...style, "--tag-peer-opacity": s["overlay.focusDim"], "--tag-chip-opacity": s["overlay.focusChipDim"], "--tag-filtered-opacity": s["overlay.filterDim"], "--tag-focus-ms": `${s["overlay.focusMs"]}ms`, "--tag-focus-stroke": `${s["overlay.focusStroke"]}px` } as CSSProperties}
      data-covered={covered ? "" : undefined}
      inert={covered}
      {...data}
    >
      {children}
    </Hardware>
  )
}

// LK9: a light scheme, and the panel's own color for theme-color and the page behind it, since Safari 26 and later
// tint the toolbars from the page background.
function useBrowserChrome(root: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const el = root.current
    if (!el || !on) return
    const html = document.documentElement
    const panel = getComputedStyle(el).backgroundColor
    let meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) {
      meta = Object.assign(document.createElement("meta"), { name: "theme-color" })
      document.head.append(meta)
    }
    meta.content = panel
    html.style.colorScheme = "light"
    html.style.backgroundColor = panel
  }, [root, on])
}

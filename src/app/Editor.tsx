import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react"
import { createPlayer } from "@/engine/engine"
import type { Player } from "@/engine/player"
import { decodePoster, posterOf } from "@/engine/poster"
import { Hardware } from "@/kit/ui/hardware"
import { buildTimeline } from "@/model/timeline"
import type { ViewManifest } from "@/model/types"
import { unreachable } from "@/model/unreachable"
import { useSettings } from "@/settings/store"
import "@/styles/layout.css"
import { Editor as EditorContext } from "./context"
import { Inspector } from "./inspector/Inspector"
import { Keymap } from "./keymap"
import { Stage } from "./Stage"
import { Timeline } from "./timeline/Timeline"
import { TopBar } from "./TopBar"
import { Transport } from "./transport/Transport"
import { useLayoutClass } from "./useLayoutClass"
import { useView } from "./view"

// How long the editor waits on the stage's poster before it shows anyway.
const POSTER_WAIT_MS = 1000

// The editor shows once the stage's poster has decoded, so its first paint has the picture on the stage, not the
// screen's black.
function usePosterReady(manifest: ViewManifest | null, player: Player | null) {
  const poster = manifest && player ? posterOf(manifest, player.snapshot().at) : null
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
  const view = useView(location.search)
  const manifest = view.status === "ready" ? view.view.manifest : null
  const player = useMemo(() => manifest && createPlayer(manifest), [manifest])
  const posterReady = usePosterReady(manifest, player)
  const shown = view.status === "error" || (view.status === "ready" && posterReady)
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
      return posterReady ? <EditorView manifest={view.view.manifest} player={player!} covered={covered} /> : <Shell covered={covered} />
    default:
      return unreachable(view)
  }
}

export function EditorView({ manifest, player, covered = false }: { manifest: ViewManifest; player: Player; covered?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const arrangement = useLayoutClass(root)
  const timeline = useMemo(() => buildTimeline(manifest.transitions), [manifest])
  const context = useMemo(() => ({ manifest, timeline, player, arrangement }), [manifest, timeline, player, arrangement])
  const { V_Key, V_Mode, V_AspectW, V_AspectH } = manifest.view
  return (
    <Shell
      root={root}
      covered={covered}
      data-view={V_Key}
      data-mode={V_Mode}
      data-layout={arrangement.layout}
      data-pointer={arrangement.pointer}
      data-timeline={arrangement.timeline}
      style={{ "--ar-w": V_AspectW, "--ar-h": V_AspectH } as CSSProperties}
    >
      <EditorContext value={context}>
        <TopBar />
        <main data-part="app">
          <div data-region="deck">
            <Stage />
            <Transport />
          </div>
          <Timeline />
          <Inspector />
        </main>
        {!covered && <Keymap />}
      </EditorContext>
    </Shell>
  )
}

type ShellProps = { root?: RefObject<HTMLDivElement | null>; covered?: boolean; children?: ReactNode; style?: CSSProperties } & Record<`data-${string}`, string>

// The one Hardware root, keyed by LK2's color, which also tints the browser chrome (LK9) once nothing covers it.
function Shell({ root, covered = false, children, style, ...data }: ShellProps) {
  const s = useSettings()
  const fallback = useRef<HTMLDivElement>(null)
  const ref = root ?? fallback
  useBrowserChrome(ref, !covered)
  // L3 and L5 are shares of the app rather than the window, so the dev pane narrows the inspector before the stage,
  // and the phone stage counts the top bar in the app's height. The phone grid gives the stage the height the page
  // wheel frees from the reel.
  const shares = {
    "--panel-share": s["layout.panel.vw"],
    "--stage-share": s["layout.phone.stageMaxH"],
    "--reel-tile-phone": `${s["reel.tileH.phone"]}px`,
  } as CSSProperties
  return (
    <Hardware
      ref={ref}
      data-kit="sheet"
      data-part="editor"
      keyColor={{ l: s["look.keyL"], c: s["look.keyC"], h: s["look.keyH"] }}
      style={{ ...shares, ...style }}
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

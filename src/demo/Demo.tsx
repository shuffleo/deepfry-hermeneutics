import { lazy, Suspense, useMemo, useRef, useSyncExternalStore, type CSSProperties } from "react"
import { Editor as EditorContext } from "@/app/context"
import { Shell } from "@/app/Editor"
import { part as playKey } from "@/app/keys/play"
import { part as stepKey } from "@/app/keys/step"
import { Stage } from "@/app/Stage"
import { PlayKey } from "@/app/transport/PlayToggle"
import { Transport } from "@/app/transport/Transport"
import { useLayoutClass } from "@/app/useLayoutClass"
import { useView } from "@/app/view"
import { devFlag } from "@/dev/flag"
import { createPlayer } from "@/engine/engine"
import type { Player } from "@/engine/player"
import type { ViewManifest } from "@/model/types"
import { unreachable } from "@/model/unreachable"
import { demoStore, useDemoSettings } from "./store"
import { Timeline, type DemoMode } from "./Timeline"
import "./demo.css"

const DemoPane = lazy(() => import("./DemoPane"))

const PAGES: { mode: DemoMode; href: string; label: string }[] = [
  { mode: "strip", href: "/demo/", label: "Strip" },
  { mode: "reel", href: "/demo/reel/", label: "Reel" },
]

// TL7: the strip and the reel the analyzer had before the page wheel, on the analyzer's stage and transport, with a
// PLAY toggle, Space and the arrows. The player scrubs with the demo's own motion rows.
export function Demo({ mode }: { mode: DemoMode }) {
  const view = useView(location.search)
  const manifest = view.status === "ready" ? view.view.manifest : null
  const player = useMemo(() => manifest && createPlayer(manifest, { scrub: demoStore().motion }), [manifest])
  switch (view.status) {
    case "loading":
      return <Shell />
    case "error":
      return (
        <Shell>
          <p role="alert">{view.error}</p>
        </Shell>
      )
    case "ready":
      return <DemoView manifest={view.view.manifest} player={player!} mode={mode} />
    default:
      return unreachable(view)
  }
}

function DemoView({ manifest, player, mode }: { manifest: ViewManifest; player: Player; mode: DemoMode }) {
  const root = useRef<HTMLDivElement>(null)
  const arrangement = useLayoutClass(root)
  const timeline = useSyncExternalStore(player.subscribe, player.timeline)
  const context = useMemo(() => ({ manifest, timeline, player, arrangement }), [manifest, timeline, player, arrangement])
  const skimmer = useDemoSettings()["look.skimmer"]
  const { V_Key, V_AspectW, V_AspectH } = manifest.view
  return (
    <Shell
      root={root}
      data-view={V_Key}
      data-layout={arrangement.layout}
      data-pointer={arrangement.pointer}
      data-demo={mode}
      style={{ "--ar-w": V_AspectW, "--ar-h": V_AspectH, "--look-skimmer": skimmer } as CSSProperties}
    >
      <EditorContext value={context}>
        <main data-part="app">
          <div data-region="deck">
            <Stage />
            <Transport>
              <PlayKey />
            </Transport>
          </div>
          <Timeline mode={mode} />
          <nav data-part="demo-nav" aria-label="Demos">
            {PAGES.map((p) => (
              <a key={p.mode} href={`${p.href}${location.search}`} aria-current={p.mode === mode ? "page" : undefined}>
                {p.label}
              </a>
            ))}
          </nav>
        </main>
        <playKey.Component />
        <stepKey.Component />
        {devFlag(location.search) && (
          <Suspense fallback={null}>
            <DemoPane />
          </Suspense>
        )}
      </EditorContext>
    </Shell>
  )
}

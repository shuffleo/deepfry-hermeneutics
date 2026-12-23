import { lazy, memo, Suspense, useCallback, useEffect, useReducer, useState } from "react"
import { devPage } from "@/dev/flag"
import { unreachable } from "@/model/unreachable"
import { loadTheatre } from "@/motion/theatre"
import { settingsStore } from "@/settings/store"
import { Intro } from "./intro/Intro"
import { home, homeStart, markSeen, onReplay, readSeen, type Home as HomeState, type HomeEvent } from "./intro/machine"
import { warmPlayback, useView, viewOnce } from "./view"

// The kit's Spec Mono faces that the editor's first paint draws with.
const KIT_FONTS = [200, 300, 400, 500].map((w) => `/fonts/spec-mono-${w}-core.woff2`)

function preloadKitFonts() {
  for (const href of KIT_FONTS) {
    if (document.head.querySelector(`link[rel="preload"][href="${href}"]`)) continue
    const link = Object.assign(document.createElement("link"), { rel: "preload", as: "font", type: "font/woff2", href, crossOrigin: "anonymous" })
    document.head.append(link)
  }
}

function loadEditor() {
  preloadKitFonts()
  return import("./Editor")
}

// Memoized: the intro's phase lives here and changes several times a round, and the covered editor's props do not.
const Editor = memo(lazy(loadEditor))
// Null in the production build, so neither page's chunk is emitted.
const ContactSheet = __HK_DEVMODE__ ? lazy(() => import("@/dev/ContactSheet")) : null
const AnalysisPage = __HK_DEVMODE__ ? lazy(() => import("@/dev/AnalysisPage")) : null

function afterFirstPaint(fn: () => void): () => void {
  let timer = 0
  const frame = requestAnimationFrame(() => {
    timer = window.setTimeout(fn)
  })
  return () => {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
  }
}

// The root URL: the intro over the editor, which mounts once the intro is skipped or ends and shows when ready.
// The view starts loading with the first render, for whichever needs it first.
function Home() {
  // The intro boot URL is immutable; changing models must not restart its
  // loader or temporarily replace the already-mounted editor.
  const [search] = useState(location.search)
  const view = useView(search)
  const loaded = view.status === "ready" ? view.view : null
  const [s, dispatch] = useReducer(
    (state: HomeState, e: HomeEvent) => home(state, e, { rounds: loaded?.manifest.view.V_Rounds ?? Infinity }),
    search,
    (q) => {
      void viewOnce(q).catch(() => {})
      return homeStart(q, { everyVisit: settingsStore().get()["intro.everyVisit"], seen: readSeen() })
    },
  )
  const [editorReady, setEditorReady] = useState(false)
  const onEditorReady = useCallback(() => setEditorReady(true), [])
  const [introAtStart] = useState(s.intro)

  useEffect(() => onReplay((from) => dispatch({ type: "REPLAY", from })), [])
  useEffect(() => {
    if (s.phase.tag === "editor") markSeen()
  }, [s.phase.tag])
  // Under the intro, the editor's chunk and Theatre load once the intro has painted.
  useEffect(() => {
    if (!introAtStart) return
    return afterFirstPaint(() => {
      void loadEditor()
      void loadTheatre().catch(() => {})
    })
  }, [introAtStart])

  // Use the onboarding interval to fill the immutable stage-image HTTP cache.
  // Once the editor mounts its own playback prefetch takes over.
  useEffect(() => {
    if (!loaded || !s.intro || s.editor) return
    return warmPlayback(loaded.manifest)
  }, [loaded, s.intro, s.editor])

  return (
    <>
      {s.editor && (
        <Suspense fallback={null}>
          <Editor onReady={onEditorReady} covered={s.phase.tag !== "editor"} />
        </Suspense>
      )}
      {s.intro && <Intro key={s.run} phase={s.phase} dispatch={dispatch} view={loaded} leaving={s.phase.tag === "editor"} editorReady={editorReady} />}
    </>
  )
}

function Page() {
  const page = devPage(location.pathname)
  switch (page) {
    case null:
      return <Home />
    case "contact-sheet":
      return ContactSheet && <ContactSheet />
    case "analysis":
      return AnalysisPage && <AnalysisPage />
    default:
      return unreachable(page)
  }
}

export function App() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  )
}

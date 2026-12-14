import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type RefObject } from "react"
import { useMedia } from "@/app/useMedia"
import type { LoadedView } from "@/app/view"
import { INTRO_START, type Phase } from "@/model/phase"
import type { Motion } from "@/motion/gsap"
import { useSettings } from "@/settings/store"
import { Announcer } from "./Announcer"
import { Composer } from "./Composer"
import { canSend, sentText, type HomeEvent } from "./machine"
import { SkipIntro } from "./SkipIntro"
import { Thread, type Turn } from "./Thread"

type IntroPhase = Extract<Phase, { tag: "intro" }>

type Props = {
  phase: Phase
  dispatch: Dispatch<HomeEvent>
  view: LoadedView | null
  // Skipped or finished: the intro takes no input and fades out once the editor under it is ready.
  leaving: boolean
  editorReady: boolean
}

let motionLoad: Promise<Motion> | undefined

// GSAP and SplitText load with the first render, beside the manifest, rather than in the first chunk.
function useMotion(): Motion | null {
  const [motion, setMotion] = useState<Motion | null>(() => {
    motionLoad ??= import("@/motion/gsap")
    return null
  })
  useEffect(() => {
    let live = true
    void motionLoad!.then((m) => live && setMotion(m))
    return () => {
      live = false
    }
  }, [])
  return motion
}

// LK9 for the intro: its scheme, and its surface for theme-color and the page. They go back on unmount unless
// something has set them since, as the editor does when it mounts under the intro.
function useIntroChrome(root: RefObject<HTMLElement | null>, scheme: "light" | "dark") {
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const html = document.documentElement
    const surface = getComputedStyle(el).backgroundColor
    let meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const before = { meta: meta?.content ?? null, scheme: html.style.colorScheme, bg: html.style.backgroundColor }
    if (!meta) {
      meta = Object.assign(document.createElement("meta"), { name: "theme-color" })
      document.head.append(meta)
    }
    meta.content = surface
    html.style.colorScheme = scheme
    html.style.backgroundColor = surface
    const tag = meta
    return () => {
      if (tag.content !== surface || html.style.backgroundColor !== surface) return
      if (before.meta === null) tag.remove()
      else tag.content = before.meta
      html.style.colorScheme = before.scheme
      html.style.backgroundColor = before.bg
    }
  }, [root, scheme])
}

const warm = new Map<string, HTMLImageElement>()

// The stills of the two rounds sent by hand, fetched as soon as the manifest names them.
function usePreloadFrames(view: LoadedView | null) {
  useEffect(() => {
    for (const f of view?.manifest.frames.slice(0, 2) ?? []) {
      for (const src of [f.F_Src.thumb, f.F_Src.mid]) {
        const url = `/media/${src}`
        if (warm.has(url)) continue
        const img = new Image()
        img.src = url
        warm.set(url, img)
      }
    }
  }, [view])
}

// AX1's fade over the editor, then GONE.
function useLeave(root: RefObject<HTMLElement | null>, go: boolean, fadeMs: number, dispatch: Dispatch<HomeEvent>) {
  useEffect(() => {
    const el = root.current
    if (!go || !el) return
    const fade = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fadeMs, fill: "forwards" })
    fade.finished.then(
      () => dispatch({ type: "GONE" }),
      () => {},
    )
    return () => fade.cancel()
  }, [root, go, fadeMs, dispatch])
}

// IN1: Gemini's chat, recreated, in which the first two prompts type out and send, and Gemini's replies develop into
// the reel's first images. Over it all sits "Skip intro" (IN10), and Esc does the same.
export function Intro({ phase, dispatch, view, leaving, editorReady }: Props) {
  const s = useSettings()
  const motion = useMotion()
  const still = useMedia("(prefers-reduced-motion: reduce)")
  const dark = useMedia("(prefers-color-scheme: dark)")
  const scheme = s["intro.scheme"] === "system" ? (dark ? "dark" : "light") : s["intro.scheme"]
  const root = useRef<HTMLDivElement>(null)
  const sentFrom = useRef<DOMRect | null>(null)
  const [said, setSaid] = useState("")
  // The last intro step stays on screen while the intro fades out.
  const [shown, setShown] = useState<IntroPhase>(INTRO_START as IntroPhase)
  if (phase.tag === "intro" && phase !== shown) setShown(phase)
  const p = phase.tag === "intro" ? phase : shown

  useIntroChrome(root, scheme)
  usePreloadFrames(view)
  useLeave(root, leaving && editorReady, s["a11y.reducedFadeMs"], dispatch)
  useEffect(() => {
    if (leaving) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dispatch({ type: "SKIP" })
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [leaving, dispatch])

  const frames = view?.manifest.frames ?? []
  const turns: Turn[] = []
  for (let r = 1; r < p.round; r++) if (frames[r - 1]) turns.push({ frame: frames[r - 1]!, state: "done" })
  const current = frames[p.round - 1]
  if (current && (p.step === "sending" || p.step === "developing")) turns.push({ frame: current, state: p.step })
  // Rounds after the second are pr-13's, which types or skips their prompts; until then they wait at an empty composer.
  const prompt = current && !p.auto && (p.step === "typing" || p.step === "ready") ? current.F_Prompt : ""
  const aspect = view ? `${view.manifest.view.V_AspectW} / ${view.manifest.view.V_AspectH}` : ""

  return (
    <div
      ref={root}
      data-part="intro"
      data-skin="gemini"
      data-scheme={scheme}
      data-step={p.step}
      data-round={p.round}
      inert={leaving}
      className="bg-page text-foreground font-gemini fixed inset-0 z-[100] grid grid-cols-[minmax(6.5rem,1fr)_minmax(0,760px)_minmax(6.5rem,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] antialiased"
      style={{ padding: "env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)" }}
    >
      <SkipIntro onSkip={() => dispatch({ type: "SKIP" })} />
      <header className="col-span-full row-start-1 flex h-14 items-center px-5">
        <span className="text-xl">Gemini</span>
      </header>
      <Thread
        turns={turns}
        aspect={aspect}
        motion={motion}
        still={still}
        reveal={{ ms: s["intro.revealMs"], blurPx: s["intro.revealBlurPx"], fadeMs: s["a11y.reducedFadeMs"] }}
        sentFrom={sentFrom}
        onSent={() => dispatch({ type: "SENT" })}
        onDeveloped={() => dispatch({ type: "DEVELOPED" })}
      />
      <Composer
        text={prompt}
        mode={s["delight.typing"] && !still ? "type" : "whole"}
        ready={p.step === "ready"}
        canSend={canSend(phase)}
        caret={{ style: s["intro.caretStyle"], ms: s["intro.caretMs"] }}
        config={{ cps: s["intro.typeCps"], jitter: s["intro.typeJitter"], punctMs: s["intro.typePunctMs"], seed: s["intro.typeSeed"] }}
        motion={motion}
        glow={{
          gradient: s["delight.glow"],
          mode: s["delight.glowMode"],
          blurPx: s["delight.glowBlurPx"],
          breathMs: s["intro.breathMs"],
          max: s["intro.glowMax"],
          still,
        }}
        onTyped={() => dispatch({ type: "TYPED" })}
        onSend={(from) => {
          sentFrom.current = from
          setSaid(sentText(p.round))
          dispatch({ type: "SEND" })
        }}
      />
      <p className="text-muted-foreground col-start-2 row-start-4 self-center py-3 text-center text-xs">Gemini can make mistakes, so double-check it</p>
      <Announcer text={said} />
    </div>
  )
}

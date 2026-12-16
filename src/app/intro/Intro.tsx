import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Dispatch, type RefObject } from "react"
import { useMedia } from "@/app/useMedia"
import type { LoadedView } from "@/app/view"
import { FAST_CHATS, FIRST_FAST_ROUND, INTRO_START, type Phase } from "@/model/phase"
import { round, type Frame } from "@/model/types"
import type { Motion } from "@/motion/gsap"
import { useSettings } from "@/settings/store"
import { Announcer } from "./Announcer"
import { Composer } from "./Composer"
import { ImagePreview } from "./ImagePreview"
import { AUTO_TEXT, canSend, doneText, sentText, type HomeEvent } from "./machine"
import { Outro } from "./Outro"
import { SkipIntro } from "./SkipIntro"
import { decodeOnce } from "./stills"
import { Thread, type Turn } from "./Thread"

type IntroPhase = Extract<Phase, { tag: "intro" }>

type Props = {
  phase: Phase
  dispatch: Dispatch<HomeEvent>
  view: LoadedView | null
  // Skipped or landed: the intro takes no input and leaves once the editor under it is ready, by the short pan or, under
  // reduced motion, a fade.
  leaving: boolean
  editorReady: boolean
}

const NO_FRAMES: readonly Frame[] = []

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
// something has set them since, as the editor does when it shows from under the intro.
function useIntroChrome(surfaceOf: RefObject<HTMLElement | null>, scheme: "light" | "dark") {
  useLayoutEffect(() => {
    const el = surfaceOf.current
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
  }, [surfaceOf, scheme])
}

function useFastStills(frames: readonly Frame[], prepare: boolean) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!prepare || !frames.length) return
    let live = true
    for (const f of frames.slice(0, FIRST_FAST_ROUND - 1)) void decodeOnce(`/media/${f.F_Src.thumb}`)
    void Promise.all(frames.slice(FIRST_FAST_ROUND - 1, FIRST_FAST_ROUND - 1 + FAST_CHATS).map((f) => decodeOnce(`/media/${f.F_Src.thumb}`))).then(() => {
      if (live) setReady(true)
    })
    return () => {
      live = false
    }
  }, [frames, prepare])
  return ready
}

export function Intro({ phase, dispatch, view, leaving, editorReady }: Props) {
  const s = useSettings()
  const motion = useMotion()
  const still = useMedia("(prefers-reduced-motion: reduce)")
  const dark = useMedia("(prefers-color-scheme: dark)")
  const scheme = s["intro.scheme"] === "system" ? (dark ? "dark" : "light") : s["intro.scheme"]
  const root = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const sentFrom = useRef<DOMRect | null>(null)
  const composer = useRef<HTMLDivElement>(null)
  const [said, setSaid] = useState("")
  const [preview, setPreview] = useState(false)
  // The last intro step stays on screen through the outro and while the intro fades out.
  const [shown, setShown] = useState<IntroPhase>(INTRO_START as IntroPhase)
  if (phase.tag === "intro" && phase !== shown) setShown(phase)
  const [outroSeen, setOutroSeen] = useState(false)
  if (phase.tag === "outro" && !outroSeen) setOutroSeen(true)
  const [fadeChrome, setFadeChrome] = useState(false)
  if (phase.tag === "outro" && phase.step === "resting" && !fadeChrome) setFadeChrome(true)
  const p = phase.tag === "intro" ? phase : shown
  const frames = view?.manifest.frames ?? NO_FRAMES
  const last = frames.length
  const [presses, setPresses] = useState(0)
  const manual = !p.auto && !outroSeen && !leaving
  const autoSend = p.auto && p.round < FIRST_FAST_ROUND
  const speedup = p.round === 4 ? s["intro.autoAcceleration"] : 1
  const autoPause = s["intro.autoPauseMs"] / speedup
  const lastPause = s["intro.finalPauseMs"]
  const fastReady = useFastStills(frames, p.round >= 2 && !still && !leaving)
  const rolling = p.step === "scrolling" && (still || fastReady)
  const [fastRowsShown, setFastRowsShown] = useState(false)
  if (phase.tag === "intro" && rolling && !still && !fastRowsShown) setFastRowsShown(true)

  useIntroChrome(surface, scheme)
  useEffect(() => {
    for (const frame of frames.slice(0, 2)) {
      void decodeOnce(`/media/${frame.F_Src.thumb}`)
      void decodeOnce(`/media/${frame.F_Src.mid}`)
    }
  }, [frames])
  useEffect(() => {
    if (leaving || preview) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) dispatch({ type: "SKIP" })
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [leaving, preview, dispatch])
  // AX3: the start of the auto rounds and the end, and nothing per round.
  useEffect(() => {
    if (p.auto) setSaid(AUTO_TEXT)
  }, [p.auto])
  useEffect(() => {
    if (outroSeen && last) setSaid(doneText(round(last)))
  }, [outroSeen, last])
  useEffect(() => {
    if (leaving || !autoSend || p.step !== "ready") return
    const timer = window.setTimeout(() => {
      sentFrom.current = composer.current?.querySelector('[data-part="prompt-text"] > span:not(.intro-caret)')?.getBoundingClientRect() ?? null
      if (!still) setPresses((count) => count + 1)
      dispatch({ type: "SEND" })
    }, autoPause)
    return () => clearTimeout(timer)
  }, [leaving, autoSend, p.step, dispatch, autoPause, still])
  useEffect(() => {
    if (leaving || p.step !== "holding") return
    const timer = window.setTimeout(() => dispatch({ type: "REVEAL_LAST" }), lastPause)
    return () => clearTimeout(timer)
  }, [leaving, p.step, dispatch, lastPause])

  const turns: Turn[] = []
  const showFinal = (rolling && !leaving) || fastRowsShown || p.step === "holding" || p.round > FIRST_FAST_ROUND || outroSeen
  for (const frame of frames.slice(0, FIRST_FAST_ROUND - 1)) {
    if (outroSeen || frame.F_Round < p.round) turns.push({ frame, state: "done" })
    else if (frame.F_Round === p.round && (p.step === "sending" || p.step === "developing")) turns.push({ frame, state: p.step })
  }
  // The chat shows 44 passing turns before the final result. All 50 still belong to the outro and editor.
  if (fastRowsShown || (outroSeen && p.round === 1 && !still)) {
    for (const frame of frames.slice(FIRST_FAST_ROUND - 1, Math.min(last - 1, FIRST_FAST_ROUND - 1 + FAST_CHATS))) turns.push({ frame, state: "fast" })
  }
  const finalFrame = frames.at(-1)
  if (showFinal && finalFrame && last >= FIRST_FAST_ROUND) {
    turns.push({ frame: finalFrame, final: true, state: outroSeen ? "done" : p.step === "developing" ? "developing" : "waiting" })
  }
  const current = frames[p.round - 1]
  const prompt = current && !outroSeen && (p.step === "typing" || p.step === "ready") ? current.F_Prompt : ""
  const typeBoost = autoSend ? s["intro.autoTypeSpeed"] * speedup : 1
  const typingConfig = { cps: s["intro.typeCps"] * typeBoost, jitter: s["intro.typeJitter"], punctMs: s["intro.typePunctMs"] / typeBoost, seed: s["intro.typeSeed"] }
  const ratio = view ? view.manifest.view.V_AspectW / view.manifest.view.V_AspectH : 1
  const aspect = view ? `${view.manifest.view.V_AspectW} / ${view.manifest.view.V_AspectH}` : ""

  return (
    <div
      ref={root}
      data-part="intro"
      data-skin="gemini"
      data-scheme={scheme}
      data-phase={phase.tag}
      data-step={phase.tag === "outro" ? phase.step : p.step}
      data-round={p.round}
      data-auto={p.auto ? "" : undefined}
      data-chrome-faded={fadeChrome ? "" : undefined}
      inert={leaving}
      className="text-foreground font-gemini fixed inset-0 z-[100] grid grid-cols-[minmax(6.5rem,1fr)_minmax(0,760px)_minmax(6.5rem,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] antialiased"
      style={
        {
          padding: "env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)",
          "--intro-radius": `${s["intro.radius"]}px`,
          "--intro-chrome-fade": `${still ? s["a11y.reducedFadeMs"] : s["intro.chromeFadeMs"]}ms`,
          "--intro-motion-blur": `${s["intro.motionBlur"] * 9}px`,
        } as CSSProperties
      }
    >
      <div ref={surface} data-part="surface" className="bg-page absolute inset-0 -z-10" />
      <SkipIntro onSkip={() => dispatch({ type: "SKIP" })} />
      <header data-part="gemini" data-intro-chrome="" className="col-span-full row-start-1 flex h-14 items-center px-5">
        <span className="text-xl">Gemini</span>
      </header>
      <Thread
        turns={turns}
        aspect={aspect}
        motion={motion}
        still={still}
        manual={manual}
        active={!leaving}
        rolling={rolling && phase.tag === "intro"}
        restAtEnd={outroSeen && p.round === 1}
        roll={{ ms: s["intro.fastScrollMs"], count: FAST_CHATS, blur: s["delight.speedBlur"] ? s["intro.motionBlur"] : 0 }}
        reveal={{ ms: autoSend ? s["intro.autoRevealMs"] / speedup : s["intro.revealMs"], blurPx: s["intro.revealBlurPx"], fadeMs: s["a11y.reducedFadeMs"] }}
        loaderMs={autoSend ? Math.min(s["intro.loaderMs"], 260) / speedup : s["intro.loaderMs"]}
        thinkMs={autoSend ? s["intro.thinkAutoMs"] / speedup : s["intro.thinkMs"]}
        shimmer={s["delight.thinking"]}
        send={{ ms: autoSend ? s["intro.autoSlideMs"] / speedup : s["intro.flipMs"], rows: s["delight.rows"], rowScale: s["intro.rowScale"], rowMs: s["intro.rowMs"] }}
        sentFrom={sentFrom.current}
        onSent={() => dispatch({ type: "SENT" })}
        onScrolled={() => dispatch({ type: "SCROLLED" })}
        onDeveloped={() => { if (!leaving) dispatch({ type: "DEVELOPED" }) }}
        onPreview={manual ? () => setPreview(true) : undefined}
      />
      <Composer
        round={p.round}
        text={prompt}
        mode={s["delight.typing"] && !still ? "type" : "whole"}
        ready={p.step === "ready"}
        canSend={canSend(phase)}
        caret={{ style: s["intro.caretStyle"], ms: s["intro.caretMs"] }}
        config={typingConfig}
        motion={motion}
        glow={{
          gradient: s["delight.glow"],
          mode: s["delight.glowMode"],
          blurPx: s["delight.glowBlurPx"],
          breathMs: s["intro.breathMs"],
          max: s["intro.glowMax"],
          still,
        }}
        press={{ armed: autoSend && !still, count: presses, ms: 140 / speedup }}
        rootRef={composer}
        onTyped={() => dispatch({ type: "TYPED" })}
        onSend={(from) => {
          sentFrom.current = from
          setSaid(sentText(p.round))
          dispatch({ type: "SEND" })
        }}
      />
      <p data-part="disclaimer" data-intro-chrome="" className="text-muted-foreground col-start-2 row-start-4 self-center py-3 text-center text-xs">
        AI can make beautiful mistakes
      </p>
      <Outro
        phase={phase}
        frames={frames}
        aspect={ratio}
        root={root}
        motion={motion}
        editorReady={editorReady}
        leaving={leaving}
        still={still}
        load={p.auto || outroSeen}
        prepare={(p.auto && p.round >= 4) || outroSeen}
        dispatch={dispatch}
      />
      <Announcer text={said} />
      {preview && manual && frames[0] && <ImagePreview frame={frames[0]} onClose={() => setPreview(false)} />}
    </div>
  )
}

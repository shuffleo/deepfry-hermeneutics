import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Dispatch, type RefObject } from "react"
import { useMedia } from "@/app/useMedia"
import type { LoadedView } from "@/app/view"
import { INTRO_START, type Phase } from "@/model/phase"
import { round, type Frame } from "@/model/types"
import type { Motion } from "@/motion/gsap"
import { loadTheatre, rampNow } from "@/motion/theatre"
import { useSettings } from "@/settings/store"
import { Announcer } from "./Announcer"
import { autoTyping, Cadence } from "./auto"
import { Composer } from "./Composer"
import { Counter } from "./Counter"
import { AUTO_TEXT, canSend, doneText, sentText, type HomeEvent } from "./machine"
import { Outro } from "./Outro"
import { SkipIntro } from "./SkipIntro"
import { decodeOnce } from "./stills"
import { Thread, type Turn } from "./Thread"

type IntroPhase = Extract<Phase, { tag: "intro" }>
type AutoTurn = { state: Turn["state"]; revealMs?: number }

type Props = {
  phase: Phase
  dispatch: Dispatch<HomeEvent>
  view: LoadedView | null
  // Skipped or finished: the intro takes no input and fades out once the editor under it is ready.
  leaving: boolean
  editorReady: boolean
}

// How many rounds ahead of the composer the auto rounds fetch and decode their stills.
const AHEAD = 6
// The outro's bitmaps decode while these last rounds run.
const PREPARE_FROM = 48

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

// Each still's thumb and mid, fetched and decoded up to `upTo` as the rounds reach them.
function usePreloadFrames(frames: readonly Frame[], upTo: number, onDecoded: (round: number) => void) {
  const done = useRef(onDecoded)
  useLayoutEffect(() => {
    done.current = onDecoded
  })
  useEffect(() => {
    let live = true
    for (const f of frames.slice(0, upTo)) {
      void Promise.all([decodeOnce(`/media/${f.F_Src.thumb}`), decodeOnce(`/media/${f.F_Src.mid}`)]).then(() => live && done.current(f.F_Round))
    }
    return () => {
      live = false
    }
  }, [frames, upTo])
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
// the reel's first images. From round 3 the rounds send themselves on Theatre's ramp (IN7, IN8, IN12), then the
// outro carries the images into the editor. Over it all sits "Skip intro" (IN10), and Esc does the same.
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
  const [imageShown, setImageShown] = useState(false)
  // The last intro step stays on screen through the outro and while the intro fades out.
  const [shown, setShown] = useState<IntroPhase>(INTRO_START as IntroPhase)
  if (phase.tag === "intro" && phase !== shown) setShown(phase)
  const [outroSeen, setOutroSeen] = useState(false)
  if (phase.tag === "outro" && !outroSeen) setOutroSeen(true)
  const p = phase.tag === "intro" ? phase : shown
  const frames = view?.manifest.frames ?? []
  const last = frames.length

  const [auto, setAuto] = useState<ReadonlyMap<number, AutoTurn>>(() => new Map())
  const setTurn = (round: number, t: AutoTurn) => setAuto((m) => new Map(m).set(round, t))
  const [presses, setPresses] = useState(0)
  const cadence = useRef<Cadence | null>(null)
  const decoded = useRef(new Set<number>())
  const autoOn = phase.tag === "intro" && phase.auto
  const typing = autoTyping(p.round, {
    until: s["intro.autoTypeUntil"],
    typing: { cps: s["intro.typeCps"], jitter: s["intro.typeJitter"], punctMs: s["intro.typePunctMs"], seed: s["intro.typeSeed"] },
    mode: s["delight.typing"] && !still ? "type" : "whole",
  })
  const typedAuto = p.auto && typing.mode === "type"

  // What the cadence does, with this render's state.
  const act = {
    send(round: number) {
      if (round <= s["intro.autoTypeUntil"] && !still) {
        setPresses((n) => n + 1)
        sentFrom.current = root.current?.querySelector('[data-part="prompt-text"]')?.getBoundingClientRect() ?? null
      }
      setTurn(round, { state: "sending" })
      dispatch({ type: "SEND" })
    },
    reveal: (round: number, ms: number) => setTurn(round, { state: "developing", revealMs: ms }),
    done: () => dispatch({ type: "DEVELOPED" }),
  }
  const acts = useRef(act)
  useLayoutEffect(() => {
    acts.current = act
  })

  // The cadence starts with the first auto round and is made where it is first needed, which may be the prompt's
  // layout effect, before this component's own effects.
  const cadenceNow = (): Cadence | null => {
    if (cadence.current || !autoOn || leaving || !last) return cadence.current
    const c = new Cadence(
      { first: p.round, last, minIntervalMs: s["intro.minIntervalMs"], still, thinkMs: s["intro.thinkAutoMs"] },
      {
        now: () => performance.now(),
        later: (ms, fn) => {
          const id = window.setTimeout(fn, ms)
          return () => clearTimeout(id)
        },
        ramp: rampNow,
        send: (r) => acts.current.send(r),
        reveal: (r, ms) => acts.current.reveal(r, ms),
        done: () => acts.current.done(),
      },
    )
    cadence.current = c
    for (const r of decoded.current) c.decoded(r)
    const go = () => c.theatre()
    void loadTheatre().then(go, go)
    return c
  }

  useIntroChrome(surface, scheme)
  usePreloadFrames(frames, p.auto || (p.round === 2 && p.step === "developing") ? p.round + AHEAD : 2, (r) => {
    decoded.current.add(r)
    cadence.current?.decoded(r)
  })
  useLeave(root, leaving && editorReady, s["a11y.reducedFadeMs"], dispatch)
  useEffect(() => {
    if (leaving) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dispatch({ type: "SKIP" })
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [leaving, dispatch])
  // AX3: the start of the auto rounds and the end, and nothing per round.
  useEffect(() => {
    if (autoOn) setSaid(AUTO_TEXT)
  }, [autoOn])
  useEffect(() => {
    if (outroSeen && last) setSaid(doneText(round(last)))
  }, [outroSeen, last])
  useEffect(() => {
    if (autoOn) cadenceNow()
  })
  useEffect(() => {
    if (leaving) cadence.current?.stop()
  }, [leaving])
  useEffect(() => () => cadence.current?.stop(), [])

  const turns: Turn[] = []
  for (let r = 1; r <= (outroSeen ? last : p.round); r++) {
    const frame = frames[r - 1]
    if (!frame) break
    const a = auto.get(r)
    const cut = still || r > s["intro.autoTypeUntil"]
    if (outroSeen) turns.push({ frame, state: "done" })
    else if (a) turns.push({ frame, state: a.state, revealMs: a.revealMs, cut })
    else if (r < p.round) turns.push({ frame, state: "done" })
    else if (p.step === "sending" || p.step === "developing") turns.push({ frame, state: p.step })
  }
  const current = frames[p.round - 1]
  const prompt = current && !outroSeen && (p.step === "typing" || p.step === "ready") ? current.F_Prompt : ""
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
      inert={leaving}
      className="text-foreground font-gemini fixed inset-0 z-[100] grid grid-cols-[minmax(6.5rem,1fr)_minmax(0,760px)_minmax(6.5rem,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] antialiased"
      style={
        {
          padding: "env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)",
          "--intro-radius": `${s["intro.radius"]}px`,
        } as CSSProperties
      }
    >
      <div ref={surface} data-part="surface" className="bg-page absolute inset-0 -z-10" />
      <SkipIntro onSkip={() => dispatch({ type: "SKIP" })} />
      <header className="col-span-full row-start-1 flex h-14 items-center justify-between px-5">
        <span className="text-xl">Gemini</span>
        <Counter
          round={outroSeen ? last : p.round}
          shown={imageShown || outroSeen}
          motion={motion}
          still={still}
          ticker={{ on: s["delight.ticker"], spring: { damping: s["intro.tickerDamping"], stiffness: s["intro.tickerStiffness"] } }}
          fade={{ ms: s["intro.tickerInMs"], risePx: s["intro.tickerRisePx"] }}
        />
      </header>
      <Thread
        turns={turns}
        aspect={aspect}
        motion={motion}
        still={still}
        reel={p.auto}
        running={autoOn && !leaving}
        reveal={{ ms: s["intro.revealMs"], blurPx: s["intro.revealBlurPx"], fadeMs: s["a11y.reducedFadeMs"] }}
        loaderMs={s["intro.loaderMs"]}
        thinkMs={s["intro.thinkMs"]}
        shimmer={s["delight.thinking"]}
        send={{ ms: s["intro.flipMs"], rows: s["delight.rows"], rowScale: s["intro.rowScale"], rowMs: s["intro.rowMs"] }}
        speed={{
          on: s["delight.speedBlur"],
          from: s["intro.speedFrom"],
          topPace: 1000 / s["intro.minIntervalMs"],
          stretchMax: s["intro.stretchMax"],
          leanMax: s["intro.leanMax"],
        }}
        composer={composer}
        sentFrom={sentFrom}
        onSent={(r) => {
          if (!auto.has(r)) return dispatch({ type: "SENT" })
          setTurn(r, { state: "sent" })
          cadence.current?.sent(r)
          if (r === last) dispatch({ type: "SENT" })
        }}
        onShown={(r) => {
          setImageShown(true)
          if (auto.has(r)) cadence.current?.shown(r)
        }}
        onDeveloped={(r) => {
          if (!auto.has(r)) return dispatch({ type: "DEVELOPED" })
          setTurn(r, { state: "done" })
          cadence.current?.revealed(r)
        }}
      />
      <Composer
        round={p.round}
        text={prompt}
        mode={p.auto ? typing.mode : s["delight.typing"] && !still ? "type" : "whole"}
        ready={p.step === "ready"}
        canSend={canSend(phase)}
        caret={{ style: s["intro.caretStyle"], ms: s["intro.caretMs"] }}
        config={p.auto ? typing.config : { cps: s["intro.typeCps"], jitter: s["intro.typeJitter"], punctMs: s["intro.typePunctMs"], seed: s["intro.typeSeed"] }}
        motion={motion}
        glow={{
          gradient: s["delight.glow"],
          mode: s["delight.glowMode"],
          blurPx: s["delight.glowBlurPx"],
          breathMs: s["intro.breathMs"],
          max: s["intro.glowMax"],
          still,
        }}
        press={{ armed: typedAuto, count: presses, ms: rampNow(p.round).pressMs }}
        rootRef={composer}
        onTyped={() => {
          dispatch({ type: "TYPED" })
          if (p.auto) cadenceNow()?.ready(p.round)
        }}
        onSend={(from) => {
          sentFrom.current = from
          setSaid(sentText(p.round))
          dispatch({ type: "SEND" })
        }}
      />
      <p data-part="disclaimer" className="text-muted-foreground col-start-2 row-start-4 self-center py-3 text-center text-xs">
        Gemini can make mistakes, so double-check it
      </p>
      <Outro
        phase={phase}
        frames={frames}
        aspect={ratio}
        root={root}
        motion={motion}
        editorReady={editorReady}
        still={still}
        load={p.auto || outroSeen}
        prepare={p.round >= PREPARE_FROM || outroSeen}
        dispatch={dispatch}
      />
      <Announcer text={said} />
    </div>
  )
}

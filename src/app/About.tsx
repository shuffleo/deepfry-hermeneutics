import { Dialog, DialogBackdrop, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog"
import gsap from "gsap"
import { useLayoutEffect, useRef } from "react"
import { Button } from "@/kit/ui/button"
import { cubicBezier, type Ease } from "@/model/ease"
import { unreachable } from "@/model/unreachable"
import type { Settings } from "@/settings/registry"
import { useSettings } from "@/settings/store"
import "@/styles/about.css"
import { canMorph, morphIn } from "./delight/AboutMorph"
import { type Scramble, scrambleIn, ScrambleText } from "./delight/ScrambleIn"
import { about, useAboutPhase, useOpenAbout } from "./aboutStore"

const TITLE = "About Anyplace Maxxing"
const LEAD = "What does an image model reach for when asked to make a place look more like itself?"
const BODY = [
  "Anyplace Maxxing is a series of image experiments. Each round asks a model to make the previous image feel more like the place it depicts.",
  "For the first series, Leo gave Google’s Nano Banana Pro one prompt: “A maximalist kitsch of Hong Kong aesthetics and symbolism. 極致港風. HK-maxxing.” Then he asked it 49 more times to try harder and add more Hong Kong. Fifty rounds answer 五十年不變, the promise that Hong Kong would stay unchanged for fifty years.",
  "The first image is already the likeliest Hong Kong: neon, red, crowds. Each round copies the last, like a drawing passed down a telephone game, and sinks deeper into cliché. The night sky fills with signs, the colours bake red, the noise climbs and the street breaks into glitter. By round 50 almost nothing of the first frame is left, yet it still reads as Hong Kong.",
  "The city’s symbols multiply as its streets lose them. Nothing is erased; the place is overwritten by its own caricature.",
  "This is an analyzer for slop. Scrub through the rounds, look closely at any corner, and read what each frame shows and what it has lost.",
  "Concept, prompts and notes by Leo.",
]

// The kit dialog's own entry scale, in hardware-screens.css: AB2's slight scale when DL7 is off.
const KIT_SCALE = 1.03

type Motion = "opening" | "open" | "closing"
type Session = { enter(): void; exit(done: () => void): void; kill(): void }
type Parts = { content: HTMLElement; backdrop: HTMLElement; surface: HTMLElement }

function prefersReducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
}

function kitEase(el: Element, token: string): gsap.EaseFunction {
  const args = /cubic-bezier\(([^)]*)\)/.exec(getComputedStyle(el).getPropertyValue(token))?.[1].split(",").map(Number)
  return args?.length === 4 && args.every(Number.isFinite) ? cubicBezier(args as unknown as Ease) : (t) => t
}

// One open-close cycle (AB2). The close plays the open backwards, faster by openMs / closeMs, so a reversal either
// way carries on from wherever the dialog is, and an exit mirrors its entry: the morph shrinks back into the key.
function createSession({ content, backdrop, surface }: Parts, s: Readonly<Settings>, key: HTMLElement | null): Session {
  const mark = (motion: Motion) => {
    content.dataset.motion = motion
    backdrop.dataset.motion = motion
  }
  const tl = gsap.timeline({ paused: true, defaults: { overwrite: "auto" }, onComplete: () => mark("open") })
  let scramble: Scramble | null = null
  let closeScale = 1
  if (prefersReducedMotion()) {
    // AX1: a plain fade both ways, and the text shows whole.
    const fade = s["a11y.reducedFadeMs"] / 1000
    tl.fromTo([backdrop, surface], { opacity: 0 }, { opacity: 1, duration: fade, ease: "none" }, 0)
  } else {
    const settle = kitEase(surface, "--ease-settle")
    const openMs = s["about.openMs"]
    closeScale = openMs / s["about.closeMs"]
    tl.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: openMs / 1000, ease: settle }, 0)
    let textAt = 0
    if (s["delight.morph"] && key && canMorph(surface, key)) {
      textAt = morphIn(tl, { surface, key, openMs, fadeMs: s["delight.morphFadeMs"], overshoot: s["delight.morphOvershoot"], ease: settle })
    } else {
      tl.fromTo(surface, { opacity: 0, scale: KIT_SCALE }, { opacity: 1, scale: 1, duration: openMs / 1000, ease: settle }, 0)
    }
    if (s["delight.scramble"]) {
      const text = scrambleIn(surface, { ms: s["delight.scrambleMs"], letters: s["delight.scrambleLetters"], offsetMs: s["delight.scrambleOffsetMs"] })
      scramble = text
      tl.call(() => void (tl.reversed() || text.timeline.play()), undefined, textAt)
    }
  }
  // A change of direction holds the frame and starts on GSAP's next tick, so the time React and layout take before
  // that frame is not skipped over: the first frame drawn after an input is the new motion's first.
  let pending: (() => void) | null = null
  const nextTick = (fn: () => void) => {
    tl.pause()
    if (pending) gsap.ticker.remove(pending)
    const run = () => {
      pending = null
      fn()
    }
    pending = run
    gsap.ticker.add(run, true)
  }
  return {
    enter() {
      mark("opening")
      tl.eventCallback("onReverseComplete", null)
      nextTick(() => {
        tl.timeScale(1).play()
        if (scramble && scramble.timeline.progress() > 0) scramble.timeline.play()
        if (tl.progress() === 1) mark("open")
      })
    },
    exit(done) {
      mark("closing")
      scramble?.timeline.pause()
      tl.eventCallback("onReverseComplete", done)
      nextTick(() => {
        tl.timeScale(closeScale).reverse()
        if (tl.progress() === 0) done()
      })
    },
    kill() {
      if (pending) gsap.ticker.remove(pending)
      tl.kill()
      scramble?.clear()
    },
  }
}

export default function About() {
  const phase = useAboutPhase()
  const openAbout = useOpenAbout()
  const settings = useSettings()
  const content = useRef<HTMLDivElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const session = useRef<Session | null>(null)
  const lastFocus = useRef<HTMLElement | null>(null)

  useLayoutEffect(
    () => () => {
      session.current?.kill()
      session.current = null
    },
    [],
  )

  useLayoutEffect(() => {
    switch (phase) {
      case "closed":
        session.current?.kill()
        session.current = null
        lastFocus.current = null
        return
      case "open": {
        const parts = { content: content.current, backdrop: backdrop.current, surface: surface.current }
        if (session.current) {
          // Reopened while closing: focus went back to the key as the close began, so it returns to where it was,
          // inside the surface, where its ring moves with the morph rather than standing at the dialog's resting box.
          if (!parts.content?.contains(document.activeElement)) {
            const back = lastFocus.current?.isConnected ? lastFocus.current : parts.surface?.querySelector<HTMLElement>('[data-part="about-body"]')
            back?.focus({ preventScroll: true })
          }
        } else if (parts.content && parts.backdrop && parts.surface) {
          session.current = createSession(parts as Parts, settings, about.key())
        }
        session.current?.enter()
        return
      }
      case "closing":
        // The page is live again as soon as the close starts, so focus goes back to the key now, not at the end.
        if (content.current?.contains(document.activeElement)) {
          lastFocus.current = document.activeElement as HTMLElement
          about.key()?.focus({ preventScroll: true })
        }
        if (session.current) session.current.exit(about.settled)
        else about.settled()
        return
      default:
        unreachable(phase)
    }
    // A session reads the settings once, as it starts.
  }, [phase])

  return (
    <Dialog open={phase !== "closed"} onOpenChange={(open) => (open ? openAbout() : about.close())} modal={phase === "open"}>
      <DialogBackdrop ref={backdrop} data-kit="backdrop" data-part="about-backdrop" style={{ transition: "none" }} />
      <DialogContent ref={content} data-kit="dialog" data-part="about" finalFocus={() => about.key()}>
        {/* GSAP runs the motion here, so the kit's own entry look and transitions on the surface are off. */}
        <div ref={surface} data-kit="dialog-surface" style={{ transition: "none", filter: "none", scale: "none", transform: "none" }}>
          <DialogTitle data-kit="dialog-title">
            <ScrambleText>{TITLE}</ScrambleText>
          </DialogTitle>
          <div data-kit="dialog-description" data-part="about-body" tabIndex={0}>
            <DialogDescription>
              <ScrambleText>{LEAD}</ScrambleText>
            </DialogDescription>
            {BODY.map((text) => (
              <p key={text}>
                <ScrambleText>{text}</ScrambleText>
              </p>
            ))}
          </div>
          <div data-kit="actions">
            {/* A kit Button rather than DialogClose, so an agent's snapshot lists it. */}
            <Button onClick={about.close}>Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

import { useLayoutEffect, useRef, type RefObject } from "react"
import type { Motion } from "@/motion/gsap"
import { typingSchedule, type TypingConfig } from "@/motion/typing"
import { PromptInputTextarea } from "@/vendor/prompt-kit/prompt-input"

type Props = {
  text: string
  // "type" splits the prompt and shows it keystroke by keystroke (IN2); "whole" shows it at once (DL1 off, AX1).
  mode: "type" | "whole"
  blink: boolean
  config: TypingConfig
  budgetMs?: number
  motion: Motion | null
  onTyped: () => void
  // The visible text, which the send moves from.
  textRef: RefObject<HTMLSpanElement | null>
  fastText?: RefObject<HTMLSpanElement | null>
}

// IN19: what the composer shows while a reply loads and no prompt is in it.
export const PLACEHOLDER = "問 Nano Banana"

// The composer's read-only prompt. A screen reader gets the whole prompt at once from a hidden read-only field; the
// shown copy types out under a caret (IN3), each character taking its place in the layout from the start so the
// composer never changes height as it types.
export function TypedPrompt({ text, mode, blink, config, budgetMs, motion, onTyped, textRef, fastText }: Props) {
  const box = useRef<HTMLSpanElement>(null)
  const typed = useRef(onTyped)
  useLayoutEffect(() => {
    typed.current = onTyped
  })
  const { cps, jitter, punctMs, seed } = config
  useLayoutEffect(() => {
    const el = box.current
    const target = textRef.current
    if (!el || !target || !text) return
    if (mode === "whole") {
      el.dataset.caret = "end"
      typed.current()
      return () => {
        delete el.dataset.caret
      }
    }
    el.dataset.caret = "start"
    if (!motion) return
    const { gsap, SplitText } = motion
    const split = SplitText.create(target, { type: "words,chars", charsClass: "intro-char", aria: "none", tag: "span" })
    gsap.set(split.chars, { visibility: "hidden" })
    if (budgetMs !== undefined) {
      const progress = { chars: 0 }
      let shown = 0
      let last: Element | undefined
      const tween = gsap.to(progress, {
        chars: split.chars.length,
        duration: budgetMs / 1000,
        ease: "none",
        onUpdate: () => {
          const end = Math.floor(progress.chars)
          if (end <= shown) return
          for (; shown < end; shown++) (split.chars[shown] as HTMLElement).style.visibility = "visible"
          last?.removeAttribute("data-caret")
          last = split.chars[shown - 1]
          last?.setAttribute("data-caret", "")
          delete el.dataset.caret
        },
        onComplete: () => typed.current(),
      })
      return () => {
        tween.kill()
        split.revert()
        delete el.dataset.caret
      }
    }
    const keys = Array.from(text)
    const gaps = typingSchedule(text, { cps, jitter, punctMs, seed })
    const tl = gsap.timeline({ onComplete: () => typed.current() })
    let at = 0
    let next = 0
    let last: Element | undefined
    keys.forEach((key, i) => {
      at += gaps[i]!
      if (/\s/.test(key)) return
      const char = split.chars[next++]
      if (!char) return
      tl.call(
        () => {
          gsap.set(char, { visibility: "visible" })
          last?.removeAttribute("data-caret")
          char.setAttribute("data-caret", "")
          delete el.dataset.caret
          last = char
        },
        undefined,
        at / 1000,
      )
    })
    tl.set({}, {}, at / 1000)
    return () => {
      tl.kill()
      split.revert()
      delete el.dataset.caret
    }
  }, [text, mode, motion, cps, jitter, punctMs, seed, budgetMs, textRef])

  return (
    <PromptInputTextarea className="px-3 py-2 text-base">
      <textarea aria-label="Prompt" readOnly tabIndex={-1} value={text} placeholder={PLACEHOLDER} className="sr-only" />
      <span ref={box} aria-hidden data-part={text ? "prompt-text" : undefined} data-caret-blink={blink && text ? "" : undefined}>
        {text ? (
          <>
            <span className="intro-caret" data-at="start" />
            <span key={text} ref={textRef} style={mode === "type" ? { visibility: "hidden" } : undefined}>
              {text}
            </span>
            <span className="intro-caret" data-at="end" />
          </>
        ) : fastText ? (
          <span ref={fastText} data-part="fast-prompt">{"\u00a0"}</span>
        ) : (
          <span className="text-muted-foreground">{PLACEHOLDER}</span>
        )}
      </span>
    </PromptInputTextarea>
  )
}

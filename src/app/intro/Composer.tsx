import { useLayoutEffect, useRef, type CSSProperties, type RefObject } from "react"
import { send } from "@/app/icons/paths"
import { SvgIcon } from "@/app/icons/Icon"
import { Glow, type GlowProps } from "@/app/delight/Glow"
import type { Motion } from "@/motion/gsap"
import type { TypingConfig } from "@/motion/typing"
import { PromptInput, PromptInputAction, PromptInputActions } from "@/vendor/prompt-kit/prompt-input"
import { TypedPrompt } from "./TypedPrompt"

type Props = {
  round: number
  text: string
  mode: "type" | "whole"
  ready: boolean
  canSend: boolean
  caret: { style: string; ms: number }
  config: TypingConfig
  budgetMs?: number
  motion: Motion | null
  glow: Omit<GlowProps, "motion" | "on">
  // The auto rounds that still type show Send active once typed, and each of their sends presses it for `ms`.
  press: { armed: boolean; count: number; ms: number }
  // The composer as the thread's speed leans and stretches it (IN21).
  rootRef: RefObject<HTMLDivElement | null>
  fastText?: RefObject<HTMLSpanElement | null>
  onTyped: () => void
  // With where the prompt's text was, for the bubble to move from.
  onSend: (from: DOMRect | null) => void
}

// prompt-kit's PromptInput, read-only: the prompt types in, and Send turns active and breathes once it has (IN4).
export function Composer({ round, text, mode, ready, canSend, caret, config, budgetMs, motion, glow, press, rootRef, fastText, onTyped, onSend }: Props) {
  const textRef = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const { count, ms } = press
  const pressed = useRef(count)
  useLayoutEffect(() => {
    if (count === pressed.current) return
    pressed.current = count
    if (!motion || !button.current) return
    const tween = motion.gsap.fromTo(button.current, { scale: 0.86 }, { scale: 1, duration: ms / 1000, ease: "power2.out" })
    return () => {
      tween.kill()
    }
  }, [count, ms, motion])
  const active = canSend || (press.armed && ready)
  return (
    <div
      ref={rootRef}
      data-part="composer"
      data-intro-chrome=""
      data-caret-style={caret.style}
      className="col-span-full row-start-3 mx-auto w-full max-w-[760px] px-4"
      style={{ "--caret-ms": `${caret.ms}ms` } as CSSProperties}
    >
      <PromptInput data-part="prompt-input">
        <TypedPrompt key={round} text={text} mode={mode} blink={ready} config={config} budgetMs={budgetMs} motion={motion} onTyped={onTyped} textRef={textRef} fastText={fastText} />
        <PromptInputActions className="justify-end">
          <PromptInputAction>
            <Glow motion={motion} on={canSend} {...glow} />
            <button
              ref={button}
              type="button"
              aria-label="Send message"
              aria-disabled={canSend ? undefined : "true"}
              onClick={() => {
                if (canSend) onSend(textRef.current?.getBoundingClientRect() ?? null)
              }}
              className={`${active ? "bg-primary text-primary-foreground" : "text-muted-foreground"} ${canSend ? "" : "cursor-default"} focus-visible:outline-ring relative flex size-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2`}
            >
              <SvgIcon path={send} size={20} />
            </button>
          </PromptInputAction>
        </PromptInputActions>
      </PromptInput>
    </div>
  )
}

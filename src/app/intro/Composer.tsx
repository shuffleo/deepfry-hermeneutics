import { useRef, type CSSProperties } from "react"
import { send } from "@/app/icons/paths"
import { SvgIcon } from "@/app/icons/Icon"
import { Glow, type GlowProps } from "@/app/delight/Glow"
import type { Motion } from "@/motion/gsap"
import type { TypingConfig } from "@/motion/typing"
import { PromptInput, PromptInputAction, PromptInputActions } from "@/vendor/prompt-kit/prompt-input"
import { TypedPrompt } from "./TypedPrompt"

type Props = {
  text: string
  mode: "type" | "whole"
  ready: boolean
  canSend: boolean
  caret: { style: string; ms: number }
  config: TypingConfig
  motion: Motion | null
  glow: Omit<GlowProps, "motion" | "on">
  onTyped: () => void
  // With where the prompt's text was, for the bubble to move from.
  onSend: (from: DOMRect | null) => void
}

// prompt-kit's PromptInput, read-only: the prompt types in, and Send turns active and breathes once it has (IN4).
export function Composer({ text, mode, ready, canSend, caret, config, motion, glow, onTyped, onSend }: Props) {
  const textRef = useRef<HTMLSpanElement>(null)
  return (
    <div
      data-part="composer"
      data-caret-style={caret.style}
      className="col-span-full row-start-3 mx-auto w-full max-w-[760px] px-4"
      style={{ "--caret-ms": `${caret.ms}ms` } as CSSProperties}
    >
      <PromptInput>
        <TypedPrompt text={text} mode={mode} blink={ready} config={config} motion={motion} onTyped={onTyped} textRef={textRef} />
        <PromptInputActions className="justify-end">
          <PromptInputAction>
            <Glow motion={motion} on={canSend} {...glow} />
            <button
              type="button"
              aria-label="Send message"
              aria-disabled={canSend ? undefined : "true"}
              onClick={() => {
                if (canSend) onSend(textRef.current?.getBoundingClientRect() ?? null)
              }}
              className={
                canSend
                  ? "bg-primary text-primary-foreground focus-visible:outline-ring relative flex size-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
                  : "text-muted-foreground focus-visible:outline-ring relative flex size-10 cursor-default items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
              }
            >
              <SvgIcon path={send} size={20} />
            </button>
          </PromptInputAction>
        </PromptInputActions>
      </PromptInput>
    </div>
  )
}

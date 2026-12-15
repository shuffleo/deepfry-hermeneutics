// Vendored from prompt-kit@5a94966 by scripts/vendor.ts. Change scripts/vendor/prompt-kit.json and rerun it; do not edit.
import { TextShimmer, type TextShimmerProps } from "./text-shimmer"
import { cn } from "@/vendor/cn"

type ThinkingBarProps = {
  className?: string
  text?: string
  onStop?: () => void
  stopLabel?: string
  shimmer?: Partial<TextShimmerProps>
}

export function ThinkingBar({
  className,
  text = "Thinking",
  onStop,
  stopLabel = "Answer now",
  shimmer,
}: ThinkingBarProps) {
  return (
    <div className={cn("flex w-full items-center justify-between", className)}>
      <TextShimmer className="cursor-default font-medium" {...shimmer}>
        {text}
      </TextShimmer>
      {onStop ? (
        <button
          onClick={onStop}
          type="button"
          className="text-muted-foreground hover:text-foreground border-muted-foreground/50 hover:border-foreground border-b border-dotted text-sm transition-colors"
        >
          {stopLabel}
        </button>
      ) : null}
    </div>
  )
}

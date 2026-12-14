// IN10: subtle and unfilled, a 40 px target first in the tab order, at the bottom right in the disclaimer's row, and
// above the outro's canvas.
export function SkipIntro({ onSkip }: { onSkip: () => void }) {
  return (
    <button
      type="button"
      data-part="skip"
      onClick={onSkip}
      className="text-muted-foreground hover:bg-foreground/5 focus-visible:outline-ring relative z-[2] col-start-3 row-start-4 mr-2 min-h-10 min-w-10 self-center justify-self-end rounded-full px-3 text-[13px] leading-5 focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      Skip intro
    </button>
  )
}

// IN10: subtle and unfilled, a 40 px target first in the tab order, at the top right, and
// above the outro's canvas.
export function SkipIntro({ onSkip }: { onSkip: () => void }) {
  return (
    <button
      type="button"
      data-part="skip"
      data-intro-chrome=""
      onClick={onSkip}
      className="text-muted-foreground hover:bg-foreground/5 focus-visible:outline-ring relative z-[3] col-start-3 row-start-1 mr-2 min-h-10 min-w-10 self-center justify-self-end rounded-full px-3 text-[13px] leading-5 focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      Skip intro
    </button>
  )
}

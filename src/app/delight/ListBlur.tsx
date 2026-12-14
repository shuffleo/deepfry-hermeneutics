import { ProgressiveBlur } from "@/vendor/magicui/progressive-blur"
import { useSetting } from "@/settings/store"

// DL4: the strongest of the eight layers at delight.blurMaxPx, each one below it half as strong, as Magic UI doubles them.
export function blurLevels(maxPx: number, layers = 8): number[] {
  return Array.from({ length: layers }, (_, i) => maxPx / 2 ** (layers - 1 - i))
}

// DL4: Magic UI's progressive blur over the end of a list while more rows sit below. It sits inside a scroll area's
// root, which hides it once the list reaches its end; the list pads its end by the same height so the last row clears.
export function ListBlur() {
  const maxPx = useSetting("delight.blurMaxPx")
  return (
    <div data-part="list-blur" aria-hidden>
      <ProgressiveBlur height="100%" position="bottom" blurLevels={blurLevels(maxPx)} />
    </div>
  )
}

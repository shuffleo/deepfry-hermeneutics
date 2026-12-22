import type { CSSProperties, ReactNode, Ref } from "react"
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from "@ui-sdk/react/scroll-area"
import { useSetting } from "@/settings/store"
import { ListBlur } from "../delight/ListBlur"

// L12: a list that scrolls inside itself, its scrollbar showing only while it scrolls. With DL4 on its end blurs under
// Magic UI's layers, or on the screen's dark glass, where a backdrop blur reads as a grey slab, fades out. A list with
// nothing focusable in it is a tab stop itself, `focusable`, whether or not it overflows, as the scroll area offers one
// only while it does and a tab panel gives up its own for it.
export function ScrollList({
  part,
  viewport,
  end = "blur",
  focusable = false,
  children,
}: {
  part: string
  viewport?: Ref<HTMLDivElement>
  end?: "blur" | "fade" | "none"
  focusable?: boolean
  children: ReactNode
}) {
  const on = useSetting("delight.blur")
  const height = useSetting("delight.blurHeight")
  return (
    <ScrollArea type="scroll" scrollHideDelay={700} data-scroll-fade data-part={part} data-blur={on && end !== "none" ? end : undefined} style={{ "--blur-height": height } as CSSProperties}>
      <ScrollAreaViewport ref={viewport} data-kit="scroll-area-viewport" tabIndex={focusable ? 0 : undefined}>
        <ScrollAreaContent data-kit="scroll-area-content">{children}</ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar data-kit="scroll-area-scrollbar">
        <ScrollAreaThumb data-kit="scroll-area-thumb" />
      </ScrollAreaScrollbar>
      {on && end === "blur" && <ListBlur />}
    </ScrollArea>
  )
}

import type { CSSProperties, ReactNode, Ref } from "react"
import { ScrollArea, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from "@ui-sdk/react/scroll-area"
import { useSetting } from "@/settings/store"
import { ListBlur } from "../delight/ListBlur"

// L12: a list that scrolls inside itself, and with DL4 on ends under the progressive blur.
export function ScrollList({ part, viewport, children }: { part: string; viewport?: Ref<HTMLDivElement>; children: ReactNode }) {
  const blur = useSetting("delight.blur")
  const height = useSetting("delight.blurHeight")
  return (
    <ScrollArea data-part={part} data-blur={blur ? "" : undefined} style={{ "--blur-height": height } as CSSProperties}>
      <ScrollAreaViewport ref={viewport} data-kit="scroll-area-viewport">
        <ScrollAreaContent data-kit="scroll-area-content">{children}</ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar data-kit="scroll-area-scrollbar">
        <ScrollAreaThumb data-kit="scroll-area-thumb" />
      </ScrollAreaScrollbar>
      {blur && <ListBlur />}
    </ScrollArea>
  )
}

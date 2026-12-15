import { ToolbarButton } from "@ui-sdk/react/toolbar"
import { about, preloadAbout, useOpenAbout } from "../aboutStore"
import type { ToolbarPart } from "./parts"

// AB3: ABOUT opens the About dialog, which morphs out of it, and has no pressed state.
function AboutKey() {
  const openAbout = useOpenAbout()
  return (
    <ToolbarButton
      data-kit="toggle"
      data-part="key"
      aria-haspopup="dialog"
      ref={about.anchor}
      onClick={openAbout}
      onPointerEnter={preloadAbout}
      onFocus={preloadAbout}
    >
      About
    </ToolbarButton>
  )
}

export const part: ToolbarPart = { slot: "end", order: 90, Component: AboutKey, bar: { side: "end", order: 90 } }

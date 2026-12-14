import type { CSSProperties, ReactNode } from "react"
import { useSetting } from "@/settings/store"
import "./annotate.css"

// DV5's entrance. The developer mode key brings in the pane as the lead, sliding 420 ms on --ease-settle (pane.css),
// and Stats.js with no motion. What enters here is support: it starts with the pane, moves less and for less time
// in the same easing family, and leaves at once on the next press. It is a transition between two states rather
// than a keyframe, so a press mid-entrance turns it around from where it stands. Off, it takes no pointer at once and
// is hidden once faded; never inert, which the app keeps for a loupe drag (LP13).
export function Entrance({ on, children }: { on: boolean; children: ReactNode }) {
  const fadeMs = useSetting("a11y.reducedFadeMs")
  return (
    <span data-part="entrance" data-on={on ? "" : undefined} aria-hidden={on ? undefined : true} style={{ "--entrance-fade": `${fadeMs}ms` } as CSSProperties}>
      {children}
    </span>
  )
}

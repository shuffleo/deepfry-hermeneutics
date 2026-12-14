import { axisOf } from "@/model/anchor"
import { anchorAt, rounds } from "@/model/timeline"
import { useEditor, usePlayhead } from "../context"

// TL10, LK3: a line in the skimmer color where the hover is, beside the playhead, while a skim shows.
export function Skimmer() {
  const { timeline } = useEditor()
  const { skim } = usePlayhead()
  if (skim?.tag !== "on") return null
  const p = axisOf(anchorAt(timeline, skim.at)) / (rounds(timeline) - 1)
  return <div data-part="skimmer" aria-hidden style={{ left: `${p * 100}%` }} />
}

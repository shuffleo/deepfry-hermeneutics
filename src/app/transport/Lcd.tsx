import { Lcd, LcdDigits } from "@/kit/ui/lcd"
import { formatTime, frameNumber, timecode } from "@/model/timeline"
import { useEditor, usePlayhead } from "../context"
import type { TransportPart } from "./parts"

// TR7, TR8: frame digits over their unlit 8s, then m:ss.s where room is short and the full timecode elsewhere. The
// Slider's value text says the same, so screen readers skip the LCD. TL10: a skim shows in the skimmer color.
function TransportLcd() {
  const { timeline, arrangement } = useEditor()
  const { at: playhead, skim } = usePlayhead()
  const at = skim?.tag === "on" ? skim.at : playhead
  const digits = frameNumber(timeline, at)
  const compact = arrangement.layout === "phone" || arrangement.layout === "short"
  return (
    <Lcd data-part="lcd" data-skim={skim?.tag === "on" ? "" : undefined} size="sm" aria-hidden>
      <LcdDigits value={digits} ghost={digits.replace(/\d/g, "8")} />
      <span data-part="timecode">{compact ? formatTime(at) : timecode(timeline, at)}</span>
    </Lcd>
  )
}

export const part: TransportPart = { slot: "start", order: 10, Component: TransportLcd }

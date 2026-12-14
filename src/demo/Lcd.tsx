import { useEditor, usePlayhead } from "@/app/context"
import { Lcd, LcdDigits } from "@/kit/ui/lcd"
import { formatTime, frameNumber, timecode } from "@/model/timeline"

// TR7, TR8: frame digits over their unlit 8s, then m:ss.s on a phone and the full timecode elsewhere. The Slider's
// value text says the same, so screen readers skip the LCD. TL10: a skim shows in the skimmer color.
export function DemoLcd() {
  const { timeline, arrangement } = useEditor()
  const { at: playhead, skim } = usePlayhead()
  const at = skim?.tag === "on" ? skim.at : playhead
  const digits = frameNumber(timeline, at)
  return (
    <Lcd data-part="lcd" data-skim={skim?.tag === "on" ? "" : undefined} size="sm" aria-hidden>
      <LcdDigits value={digits} ghost={digits.replace(/\d/g, "8")} />
      <span data-part="timecode">{arrangement.device === "phone" ? formatTime(at) : timecode(timeline, at)}</span>
    </Lcd>
  )
}

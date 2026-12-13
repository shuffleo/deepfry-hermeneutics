import { BarGraph } from "@/kit/ui/bar-graph"
import { useSettings } from "@/settings/store"
import type { TransportPart } from "./parts"

// AU7's bar graph, flat until the audio graph feeds it.
function Meter() {
  const s = useSettings()
  return (
    <div data-part="meter">
      <BarGraph values={Array.from({ length: s["audio.bands"] }, () => 0)} segments={s["audio.segments"]} label="Ambient audio level" />
    </div>
  )
}

export const part: TransportPart = { slot: "start", order: 20, Component: Meter }

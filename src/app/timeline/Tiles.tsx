import { mediaUrl } from "@/model/media"
import { useEditor } from "../context"

// Every frame's thumb tier, in order. Decorative: the timeline Slider carries the value.
export function Tiles() {
  const { manifest } = useEditor()
  return (
    <div data-part="tiles" aria-hidden>
      {manifest.frames.map((f) => (
        <img key={f.F_Round} data-tile data-round={f.F_Round} src={mediaUrl(f.F_Src.thumb)} alt="" draggable={false} decoding="async" />
      ))}
    </div>
  )
}

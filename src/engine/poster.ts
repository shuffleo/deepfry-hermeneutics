import { mediaUrl } from "@/model/media"
import { anchorAt, buildTimeline } from "@/model/timeline"
import type { Ms, ViewManifest } from "@/model/types"

type Decodable = { src: string; decode?: () => Promise<void> }

// The stage's first picture: the thumb of the round the player starts on, which stands in until the canvas draws.
export function posterOf(manifest: ViewManifest, at: Ms): string | undefined {
  const r = anchorAt(buildTimeline(manifest.transitions), at).round
  const src = manifest.frames[r - 1]?.F_Src.thumb
  return src && mediaUrl(src)
}

// Resolves once the poster has decoded, so an <img> of it paints in its first frame. It also resolves after `waitMs`
// and when decoding fails, so the editor never waits long on a stand-in.
export function decodePoster(src: string, waitMs: number, image: () => Decodable = () => new Image()): Promise<void> {
  const img = image()
  img.src = src
  const decoded = Promise.resolve()
    .then(() => img.decode?.())
    .catch(() => {})
  let timer: ReturnType<typeof setTimeout> | undefined
  const waited = new Promise<void>((resolve) => (timer = setTimeout(resolve, waitMs)))
  return Promise.race([decoded, waited]).then(() => clearTimeout(timer))
}

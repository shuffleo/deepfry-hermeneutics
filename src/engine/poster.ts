import { mediaUrl } from "@/model/media"
import { anchorAt, type Timeline } from "@/model/timeline"
import type { Ms, ViewManifest } from "@/model/types"

type Decodable = { src: string; decode?: () => Promise<void> }

// The stage's first picture: the stage-quality still of the round the player starts on, which stands in until the canvas draws.
export function posterOf(manifest: ViewManifest, tl: Timeline, at: Ms): string | undefined {
  const r = anchorAt(tl, at).round
  const src = manifest.frames[r - 1]?.F_Src.mid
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


// Unlike the introductory deadline, source switching retains the current image if the incoming poster fails.
// A maximum wait releases the VCR on a network failure instead of leaving it running indefinitely.
export async function decodeSwitchPoster(src: string, image: () => Decodable = () => new Image(), waitMs = 15000): Promise<void> {
  const img = image()
  img.src = src
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      Promise.resolve().then(() => img.decode?.()),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("New source image timed out")), waitMs) }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

// Keep only a few decoded first images in memory. Warmup and user-initiated
// switches share one promise; failed images are always retryable.
const switchPosters = new Map<string, Promise<HTMLImageElement>>()
export function prepareSwitchPoster(src: string): Promise<HTMLImageElement> {
  const existing = switchPosters.get(src)
  if (existing) return existing
  const img = new Image()
  const pending = decodeSwitchPoster(src, () => img).then(() => img, (error: unknown) => {
    if (switchPosters.get(src) === pending) switchPosters.delete(src)
    throw error
  })
  switchPosters.set(src, pending)
  while (switchPosters.size > 4) switchPosters.delete(switchPosters.keys().next().value!)
  return pending
}

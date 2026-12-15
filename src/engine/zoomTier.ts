import { mediaUrl } from "@/model/media"
import type { Round, ViewManifest } from "@/model/types"
import type { Bitmap } from "./media"

type Options<B extends Bitmap, F> = {
  manifest: ViewManifest
  // MD8: one zoom frame stays decoded on phones and tablets, two on desktops.
  keep: number
  fetch(url: string, signal: AbortSignal): Promise<F>
  decode(file: F): Promise<B>
  onChange?(): void
}

export type ZoomTier<B extends Bitmap = Bitmap> = {
  want(round: Round): void
  picture(round: Round): B | null
  decodedBytes(): number
  dispose(): void
}

// MD8: the zoom tier is worth its bytes once the magnified view needs more pixels across than the stage tier holds,
// and only for frames whose native size is wider than the stage tier, since zoom is the native size.
export function needsZoom(o: { backingWidth: number; zoom: number; stageWidth: number; nativeWidth: number }): boolean {
  return o.nativeWidth > o.stageWidth && o.backingWidth * o.zoom > o.stageWidth
}

export function createZoomTier<B extends Bitmap, F = Blob>(o: Options<B, F>): ZoomTier<B> {
  const abort = new AbortController()
  const decoded = new Map<Round, B>()
  const loading = new Set<Round>()
  // Most recently wanted last; only the last `keep` stay.
  let wanted: Round[] = []
  let disposed = false

  const kept = (r: Round) => wanted.slice(-o.keep).includes(r)

  const evict = () => {
    for (const [r, bitmap] of decoded) {
      if (kept(r)) continue
      bitmap.close()
      decoded.delete(r)
    }
  }

  const load = (r: Round) => {
    const src = o.manifest.frames[r - 1]?.F_Src.zoom
    if (!src) return
    loading.add(r)
    o.fetch(mediaUrl(src), abort.signal)
      .then((file) => o.decode(file))
      .then(
        (bitmap) => {
          loading.delete(r)
          if (disposed || !kept(r)) return bitmap.close()
          decoded.set(r, bitmap)
          o.onChange?.()
        },
        (e: unknown) => {
          loading.delete(r)
          if (!disposed) console.error(`media: zoom ${r} did not load`, e)
        },
      )
  }

  return {
    want(r) {
      if (disposed) return
      wanted = [...wanted.filter((w) => w !== r), r].slice(-o.keep)
      evict()
      if (!decoded.has(r) && !loading.has(r)) load(r)
    },
    picture: (r) => decoded.get(r) ?? null,
    decodedBytes: () => [...decoded.values()].reduce((n, b) => n + b.width * b.height * 4, 0),
    dispose() {
      disposed = true
      abort.abort()
      for (const bitmap of decoded.values()) bitmap.close()
      decoded.clear()
    },
  }
}

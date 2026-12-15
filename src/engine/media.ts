import type { Round, ViewManifest } from "@/model/types"
import { unreachable } from "@/model/unreachable"
import { createPrefetchQueue, prefetchPlan, type Need } from "./prefetch"
import type { StageTier } from "./tier"

export type Bitmap = { width: number; height: number; close(): void }
export type Picture<B extends Bitmap = Bitmap> = { bitmap: B; tier: "stage" | "thumb" }

type Options<B extends Bitmap> = {
  manifest: ViewManifest
  tier: StageTier
  fetch(url: string, signal: AbortSignal): Promise<Blob>
  decode(blob: Blob): Promise<B>
  concurrency?: number
  // A picture was decoded, so the stage may have something sharper to draw.
  onChange?(): void
}

export type MediaStore<B extends Bitmap = Bitmap> = {
  start(): void
  // The stage-tier stills to keep decoded (MD5); stills outside it are closed.
  setWindow(rounds: readonly Round[]): void
  jump(round: Round): void
  // The sharpest decoded picture of a frame: its stage-tier still, else its thumb.
  still(round: Round): Picture<B> | null
  // Its thumb alone, which stands in while a scrub crosses frames faster than stills can follow (TL15).
  thumb(round: Round): Picture<B> | null
  decodedBytes(): number
  dispose(): void
}

// Firefox fails every running fetch, and WebKit every pending blob read, as a reload or navigation begins, before
// pagehide. The page that leaves takes the pending report with it, so only a failure on a page that stayed is reported.
const FAILURE_REPORT_MS = 1000

export function createMediaStore<B extends Bitmap>(o: Options<B>): MediaStore<B> {
  const { manifest } = o
  const queue = createPrefetchQueue(prefetchPlan(manifest, { tier: o.tier }))
  const abort = new AbortController()
  const stageBlobs = new Map<Round, Blob>()
  const thumbs = new Map<Round, B>()
  const stage = new Map<Round, B>()
  const decoding = new Set<Round>()
  let window = new Set<Round>()
  let active = 0
  let started = false
  let disposed = false

  const changed = () => o.onChange?.()
  const report = (message: string, e: unknown) =>
    setTimeout(() => {
      if (!disposed) console.error(message, e)
    }, FAILURE_REPORT_MS)

  const decodeStage = (r: Round) => {
    const blob = stageBlobs.get(r)
    if (!blob || stage.has(r) || decoding.has(r)) return
    decoding.add(r)
    o.decode(blob).then(
      (bitmap) => {
        decoding.delete(r)
        if (disposed || !window.has(r)) return bitmap.close()
        stage.set(r, bitmap)
        changed()
      },
      (e: unknown) => {
        decoding.delete(r)
        report(`media: still ${r} did not decode`, e)
      },
    )
  }

  const take = (need: Need, blob: Blob) => {
    switch (need.kind) {
      case "thumb":
        o.decode(blob).then(
          (bitmap) => {
            if (disposed) return bitmap.close()
            thumbs.set(need.round, bitmap)
            changed()
          },
          (e: unknown) => report(`media: thumb ${need.round} did not decode`, e),
        )
        return
      case "stage":
        stageBlobs.set(need.round, blob)
        if (window.has(need.round)) decodeStage(need.round)
        return
      default:
        unreachable(need.kind)
    }
  }

  const pump = () => {
    while (started && !disposed && active < (o.concurrency ?? 4)) {
      const need = queue.next()
      if (!need) return
      active++
      o.fetch(need.url, abort.signal)
        .then(
          (blob) => {
            if (!disposed) take(need, blob)
          },
          (e: unknown) => report(`media: ${need.url} did not load`, e),
        )
        .finally(() => {
          active--
          pump()
        })
    }
  }

  const thumbOf = (r: Round): Picture<B> | null => {
    const thumb = thumbs.get(r)
    return thumb ? { bitmap: thumb, tier: "thumb" } : null
  }

  return {
    start() {
      started = true
      pump()
    },
    setWindow(rounds) {
      window = new Set(rounds)
      for (const [r, bitmap] of stage) {
        if (window.has(r)) continue
        bitmap.close()
        stage.delete(r)
      }
      for (const r of rounds) decodeStage(r)
    },
    jump(round) {
      queue.jump(round)
      pump()
    },
    still(round) {
      const sharp = stage.get(round)
      if (sharp) return { bitmap: sharp, tier: "stage" }
      return thumbOf(round)
    },
    thumb: thumbOf,
    decodedBytes() {
      let bytes = 0
      for (const b of thumbs.values()) bytes += b.width * b.height * 4
      for (const b of stage.values()) bytes += b.width * b.height * 4
      return bytes
    },
    dispose() {
      disposed = true
      abort.abort()
      for (const b of thumbs.values()) b.close()
      for (const b of stage.values()) b.close()
      thumbs.clear()
      stage.clear()
      stageBlobs.clear()
    },
  }
}

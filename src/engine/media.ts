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
  // MD5: while the zoom tier loads for the frame on screen, the preload stands aside for it: the stage stills in
  // flight are called off and wait at the front of the queue, and nothing new starts until it ends.
  standAside(on: boolean): void
  decodedBytes(): number
  dispose(): void
}

// Firefox fails every running fetch, and WebKit every pending blob read, as a reload or navigation begins, before
// pagehide. The page that leaves takes the pending report with it, so only a failure on a page that stayed is reported.
const FAILURE_REPORT_MS = 1000

export function createMediaStore<B extends Bitmap>(o: Options<B>): MediaStore<B> {
  const { manifest } = o
  const queue = createPrefetchQueue(prefetchPlan(manifest, { tier: o.tier }))
  const flights = new Map<Need, AbortController>()
  const stageBlobs = new Map<Round, Blob>()
  const thumbs = new Map<Round, B>()
  const stage = new Map<Round, B>()
  const decoding = new Set<Round>()
  let window = new Set<Round>()
  let started = false
  let aside = false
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
    while (started && !disposed && !aside && flights.size < (o.concurrency ?? 4)) {
      const need = queue.next()
      if (!need) return
      const flight = new AbortController()
      flights.set(need, flight)
      o.fetch(need.url, flight.signal)
        .then(
          (blob) => {
            if (!disposed) take(need, blob)
          },
          (e: unknown) => {
            if (!flight.signal.aborted) report(`media: ${need.url} did not load`, e)
          },
        )
        .finally(() => {
          if (flights.get(need) === flight) flights.delete(need)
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
      // Move the current and neighbouring stills ahead of the background sequence.
      // Caller orders the window by distance from the playhead.
      for (const r of [...rounds].reverse()) queue.jump(r)
      pump()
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
    standAside(on) {
      if (on === aside) return
      aside = on
      if (!on) return pump()
      const off = [...flights].filter(([need]) => need.kind === "stage")
      for (const [need, flight] of off) {
        flights.delete(need)
        flight.abort()
      }
      queue.retry(off.map(([need]) => need))
    },
    decodedBytes() {
      let bytes = 0
      for (const b of thumbs.values()) bytes += b.width * b.height * 4
      for (const b of stage.values()) bytes += b.width * b.height * 4
      return bytes
    },
    dispose() {
      disposed = true
      for (const flight of flights.values()) flight.abort()
      for (const b of thumbs.values()) b.close()
      for (const b of stage.values()) b.close()
      thumbs.clear()
      stage.clear()
      stageBlobs.clear()
    },
  }
}

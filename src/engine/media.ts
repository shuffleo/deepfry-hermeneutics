import type { Round, ViewManifest } from "@/model/types"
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
  // A picture was decoded or a clip arrived, so the stage may have something sharper to draw.
  onChange?(): void
}

export type MediaStore<B extends Bitmap = Bitmap> = {
  start(): void
  // The stage-tier stills to keep decoded (MD5); stills outside it are closed.
  setWindow(rounds: readonly Round[]): void
  // Clips stay fetched from one transition behind the playhead to `ahead` in front of it; the rest wait or go.
  setClipRange(round: Round, ahead: number): void
  jump(round: Round): void
  // The sharpest decoded picture of a frame: its stage-tier still, else its thumb.
  still(round: Round): Picture<B> | null
  // Its thumb alone, which stands in while a scrub crosses frames faster than stills can follow (TL15).
  thumb(round: Round): Picture<B> | null
  clip(transition: number): Promise<Blob | undefined>
  decodedBytes(): number
  dispose(): void
}

// Firefox fails every running fetch as a reload or navigation begins, before pagehide. The page that leaves takes the
// pending report with it, so only a fetch that failed on a page that stayed is reported.
const FAILURE_REPORT_MS = 1000

export function createMediaStore<B extends Bitmap>(o: Options<B>): MediaStore<B> {
  const { manifest } = o
  const plan = prefetchPlan(manifest, { tier: o.tier })
  const queue = createPrefetchQueue(plan)
  // Clips waiting in the queue, deferred or in flight, so a clip asked for again is fetched once.
  const clipsPending = new Set(plan.filter((n) => n.kind === "clip").map((n) => n.round))
  const abort = new AbortController()
  const stageBlobs = new Map<Round, Blob>()
  const clipBlobs = new Map<Round, Blob>()
  const thumbs = new Map<Round, B>()
  const stage = new Map<Round, B>()
  const decoding = new Set<Round>()
  const waiters = new Map<Round, ((blob: Blob | undefined) => void)[]>()
  const deferred: Need[] = []
  let window = new Set<Round>()
  let clipRange = { from: 1, to: Infinity }
  let active = 0
  let started = false
  let disposed = false

  const changed = () => o.onChange?.()
  const inClipRange = (r: Round) => r >= clipRange.from && r <= clipRange.to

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
        if (!disposed) console.error(`media: still ${r} did not decode`, e)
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
          (e: unknown) => console.error(`media: thumb ${need.round} did not decode`, e),
        )
        return
      case "stage":
        stageBlobs.set(need.round, blob)
        if (window.has(need.round)) decodeStage(need.round)
        return
      case "clip":
        clipsPending.delete(need.round)
        if (!inClipRange(need.round) && !waiters.has(need.round)) return
        clipBlobs.set(need.round, blob)
        for (const resolve of waiters.get(need.round) ?? []) resolve(blob)
        waiters.delete(need.round)
        changed()
        return
    }
  }

  const pump = () => {
    while (started && !disposed && active < (o.concurrency ?? 4)) {
      const need = queue.next()
      if (!need) return
      if (need.kind === "clip" && !inClipRange(need.round) && !waiters.has(need.round)) {
        deferred.push(need)
        continue
      }
      active++
      o.fetch(need.url, abort.signal)
        .then(
          (blob) => {
            if (!disposed) take(need, blob)
          },
          (e: unknown) => {
            if (need.kind === "clip") clipsPending.delete(need.round)
            setTimeout(() => {
              if (!disposed) console.error(`media: ${need.url} did not load`, e)
            }, FAILURE_REPORT_MS)
          },
        )
        .finally(() => {
          active--
          pump()
        })
    }
  }

  const requeue = (r: Round) => {
    const i = deferred.findIndex((n) => n.round === r)
    if (i === -1) return false
    queue.push(deferred.splice(i, 1)[0]!)
    return true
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
    setClipRange(round, ahead) {
      clipRange = { from: round - 1, to: round + ahead }
      for (const r of clipBlobs.keys()) if (!inClipRange(r)) clipBlobs.delete(r)
      for (const need of [...deferred]) if (inClipRange(need.round)) requeue(need.round)
      pump()
    },
    jump(round) {
      requeue(round)
      queue.jump(round)
      pump()
    },
    still(round) {
      const sharp = stage.get(round)
      if (sharp) return { bitmap: sharp, tier: "stage" }
      return thumbOf(round)
    },
    thumb: thumbOf,
    clip(transition) {
      const t = manifest.transitions[transition]
      if (!t?.T_Clip || disposed) return Promise.resolve(undefined)
      const from = t.T_From
      const blob = clipBlobs.get(from)
      if (blob) return Promise.resolve(blob)
      return new Promise((resolve) => {
        waiters.set(from, [...(waiters.get(from) ?? []), resolve])
        if (!clipsPending.has(from)) {
          clipsPending.add(from)
          queue.push(plan.find((n) => n.kind === "clip" && n.round === from)!)
        }
        requeue(from)
        queue.jump(from)
        pump()
      })
    },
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
      clipBlobs.clear()
      for (const list of waiters.values()) for (const resolve of list) resolve(undefined)
      waiters.clear()
    },
  }
}

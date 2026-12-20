import { mkdir } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { sha256File } from "../media/hash.ts"
import { downloadFile, postPresign, type FetchLike } from "./krea.ts"
import { appendLog, loadLog, padRound, resumeState, type RoundRecord } from "./log.ts"
import type { LoopSpec } from "./models.ts"
import { promptFor } from "./prompts.ts"
import { clearPending, loadPending, nextSignal, savePending, writeSignal, type Signal } from "./signal.ts"

export async function recordSubmitted(
  spec: LoopSpec,
  dir: string,
  jobId: string,
  opts: { until: number; count?: number; now?: () => Date },
): Promise<Signal> {
  const records = await loadLog(dir)
  const signal = nextSignal({ spec, records, pending: await loadPending(dir), until: opts.until, count: opts.count })
  if (signal.action !== "generate_image") {
    throw new Error(`${spec.id}: --submitted expects a generate_image signal, got ${signal.action}`)
  }
  const pending = await loadPending(dir)
  await appendLog(dir, {
    round: signal.round,
    prompt: promptFor(signal.round),
    jobId,
    status: "submitted",
    model: spec.model,
    imageUrl: pending?.imageUrl,
    submittedAt: (opts.now ?? (() => new Date()))().toISOString(),
  })
  await clearPending(dir)
  return refresh(spec, dir, opts)
}

export async function recordComplete(
  spec: LoopSpec,
  dir: string,
  url: string,
  opts: { until: number; count?: number; now?: () => Date; jobId?: string; fetch?: FetchLike },
): Promise<{ signal: Signal; record: RoundRecord }> {
  const records = await loadLog(dir)
  const state = resumeState(records, spec.firstRound)
  if (state.kind !== "inflight") throw new Error(`${spec.id}: --complete needs a submitted job in the log`)
  if (opts.jobId && opts.jobId !== state.record.jobId) {
    throw new Error(`${spec.id}: --job-id ${opts.jobId} does not match inflight ${state.record.jobId}`)
  }
  await mkdir(path.join(dir, "frames"), { recursive: true })
  const dest = path.join(dir, "frames", padRound(state.record.round))
  const localPath = await downloadFile(url, dest, { fetch: opts.fetch })
  const meta = await sharp(localPath).metadata()
  const record: RoundRecord = {
    ...state.record,
    status: "completed",
    imageUrl: url,
    localPath,
    hash: await sha256File(localPath),
    width: meta.width,
    height: meta.height,
    completedAt: (opts.now ?? (() => new Date()))().toISOString(),
  }
  await appendLog(dir, record)
  return { signal: await refresh(spec, dir, opts), record }
}

export async function recordFailed(
  spec: LoopSpec,
  dir: string,
  error: { code: string; message?: string },
  opts: { until: number; count?: number; now?: () => Date; jobId?: string },
): Promise<Signal> {
  const records = await loadLog(dir)
  const state = resumeState(records, spec.firstRound)
  if (state.kind !== "inflight") throw new Error(`${spec.id}: --failed needs a submitted job in the log`)
  if (opts.jobId && opts.jobId !== state.record.jobId) {
    throw new Error(`${spec.id}: --job-id ${opts.jobId} does not match inflight ${state.record.jobId}`)
  }
  await appendLog(dir, {
    ...state.record,
    status: "failed",
    error,
    completedAt: (opts.now ?? (() => new Date()))().toISOString(),
  })
  return refresh(spec, dir, opts)
}

export async function recordUploaded(
  spec: LoopSpec,
  dir: string,
  imageUrl: string,
  opts: { until: number; count?: number },
): Promise<Signal> {
  const records = await loadLog(dir)
  const signal = nextSignal({ spec, records, until: opts.until, count: opts.count })
  if (signal.action !== "get_upload_url") {
    throw new Error(`${spec.id}: --uploaded expects a get_upload_url signal, got ${signal.action}`)
  }
  await savePending(dir, { round: signal.round, imageUrl })
  return refresh(spec, dir, opts)
}

export async function uploadPresign(
  spec: LoopSpec,
  dir: string,
  uploadUrl: string,
  opts: { until: number; count?: number; fetch?: FetchLike },
): Promise<Signal> {
  const records = await loadLog(dir)
  const signal = nextSignal({ spec, records, until: opts.until, count: opts.count })
  if (signal.action !== "get_upload_url") {
    throw new Error(`${spec.id}: --presign expects a get_upload_url signal, got ${signal.action}`)
  }
  const imageUrl = await postPresign(uploadUrl, signal.file, { fetch: opts.fetch })
  await savePending(dir, { round: signal.round, imageUrl })
  return refresh(spec, dir, opts)
}

export async function refresh(
  spec: LoopSpec,
  dir: string,
  opts: { until: number; count?: number },
): Promise<Signal> {
  const signal = nextSignal({
    spec,
    records: await loadLog(dir),
    pending: await loadPending(dir),
    until: opts.until,
    count: opts.count,
  })
  await writeSignal(dir, signal)
  return signal
}

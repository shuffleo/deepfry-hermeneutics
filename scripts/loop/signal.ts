import { mkdir, readFile, unlink, writeFile } from "node:fs/promises"
import path from "node:path"
import { resumeState, type RoundRecord } from "./log.ts"
import type { LoopId, LoopSpec } from "./models.ts"

export type McpGenerate = {
  action: "generate_image"
  loop: LoopId
  round: number
  model: string
  input: Record<string, unknown>
  mcp: { tool: "generate_image"; sync: false }
}

export type McpUpload = {
  action: "get_upload_url"
  loop: LoopId
  round: number
  file: string
  mcp: { tool: "get_upload_url" }
}

export type McpPoll = {
  action: "poll"
  loop: LoopId
  round: number
  jobId: string
  mcp: { tool: "get_job"; jobId: string }
  note: string
}

export type McpDone = { action: "done"; loop: LoopId; lastRound: number }
export type McpFailed = {
  action: "failed"
  loop: LoopId
  round: number
  jobId: string
  error: { code: string; message?: string }
}

export type Signal = McpGenerate | McpUpload | McpPoll | McpDone | McpFailed

export type PendingUpload = { round: number; imageUrl: string }

export function signalPath(dir: string): string {
  return path.join(dir, "signal.json")
}

export function pendingPath(dir: string): string {
  return path.join(dir, "pending.json")
}

export function configPath(dir: string): string {
  return path.join(dir, "run.json")
}

export type RunConfig = { until: number; count?: number }

export function resolveRun(
  saved: RunConfig | undefined,
  args: { until: number; roundsSet: boolean; count?: number; countSet: boolean },
): RunConfig {
  const until = args.roundsSet || saved === undefined ? args.until : saved.until
  const count = args.countSet ? args.count : args.roundsSet ? undefined : saved?.count
  return count === undefined ? { until } : { until, count }
}

export async function loadJson<T>(file: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw error
  }
}

export async function writeSignal(dir: string, signal: Signal): Promise<void> {
  await mkdir(dir, { recursive: true })
  await writeFile(signalPath(dir), `${JSON.stringify(signal, null, 2)}\n`)
}

export async function loadPending(dir: string): Promise<PendingUpload | undefined> {
  return loadJson<PendingUpload>(pendingPath(dir))
}

export async function savePending(dir: string, pending: PendingUpload): Promise<void> {
  await mkdir(dir, { recursive: true })
  await writeFile(pendingPath(dir), `${JSON.stringify(pending)}\n`)
}

export async function clearPending(dir: string): Promise<void> {
  try {
    await unlink(pendingPath(dir))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
  }
}

export function sourceFile(spec: LoopSpec, previous: RoundRecord | undefined, round: number): string | undefined {
  if (previous?.localPath) return previous.localPath
  if (spec.seed && round === spec.seed.round + 1) return spec.seed.file
  return undefined
}

export function completedNew(records: RoundRecord[], firstRound: number): number {
  return records.filter((r) => r.status === "completed" && r.round >= firstRound).length
}

export function nextSignal(opts: {
  spec: LoopSpec
  records: RoundRecord[]
  pending?: PendingUpload
  until: number
  count?: number
}): Signal {
  const { spec } = opts
  const state = resumeState(opts.records, spec.firstRound)
  if (state.kind === "failed") {
    return {
      action: "failed",
      loop: spec.id,
      round: state.record.round,
      jobId: state.record.jobId,
      error: state.record.error ?? { code: "failed" },
    }
  }
  if (state.kind === "inflight") {
    return {
      action: "poll",
      loop: spec.id,
      round: state.record.round,
      jobId: state.record.jobId,
      mcp: { tool: "get_job", jobId: state.record.jobId },
      note: "MCP generate_image widget polls on its own. Call get_job only if that widget did not return a URL, then pnpm loop -- --complete --url <result>.",
    }
  }

  const round = state.round
  const done: McpDone = {
    action: "done",
    loop: spec.id,
    lastRound: state.previous?.round ?? spec.firstRound - 1,
  }
  if (round > opts.until) return done
  if (opts.count !== undefined && completedNew(opts.records, spec.firstRound) >= opts.count) return done

  if (opts.pending && opts.pending.round === round) {
    return generateSignal(spec, round, opts.pending.imageUrl)
  }

  const file = sourceFile(spec, state.previous, round)
  if (file) {
    return { action: "get_upload_url", loop: spec.id, round, file, mcp: { tool: "get_upload_url" } }
  }
  if (round > spec.firstRound) throw new Error(`${spec.id} round ${round} has no previous local frame to edit`)
  return generateSignal(spec, round)
}

function generateSignal(spec: LoopSpec, round: number, imageUrl?: string): McpGenerate {
  return {
    action: "generate_image",
    loop: spec.id,
    round,
    model: spec.model,
    input: spec.input({ round, imageUrl }),
    mcp: { tool: "generate_image", sync: false },
  }
}

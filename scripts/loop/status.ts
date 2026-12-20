import { unreachable } from "../../src/model/unreachable.ts"
import { completedNew, nextSignal, type Signal } from "./signal.ts"
import { plannedRounds, type LoopId, type LoopSpec } from "./models.ts"
import type { RoundRecord } from "./log.ts"

export type LoopStatus = {
  id: LoopId
  until: number
  completed: number
  remaining: number
  last?: { round: number; path?: string; size?: string }
  signal: Signal
}

export function loopStatus(opts: {
  spec: LoopSpec
  records: RoundRecord[]
  pending?: { round: number; imageUrl: string }
  until: number
  count?: number
}): LoopStatus {
  const { spec } = opts
  const signal = nextSignal(opts)
  const completed = completedNew(opts.records, spec.firstRound)
  const remaining = Math.max(0, plannedRounds(spec, opts.until, opts.count).length - completed)
  const last = [...opts.records].reverse().find((record) => record.status === "completed")
  return {
    id: spec.id,
    until: opts.until,
    completed,
    remaining,
    last: last
      ? {
          round: last.round,
          path: last.localPath,
          size: last.width !== undefined && last.height !== undefined ? `${last.width}×${last.height}` : undefined,
        }
      : undefined,
    signal,
  }
}

export function formatStatus(status: LoopStatus): string {
  const last = status.last
    ? ` last ${status.last.round}${status.last.size ? ` ${status.last.size}` : ""}${status.last.path ? ` ${status.last.path}` : ""}`
    : ""
  return `${status.id}: ${status.completed} completed, ${status.remaining} remaining (until ${status.until})${last}\n  next: ${formatAction(status.signal)}`
}

function formatAction(signal: Signal): string {
  switch (signal.action) {
    case "generate_image":
      return `generate_image round ${signal.round}`
    case "get_upload_url":
      return `get_upload_url round ${signal.round}`
    case "poll":
      return `poll round ${signal.round} ${signal.jobId}`
    case "done":
      return `done lastRound ${signal.lastRound}`
    case "failed":
      return `failed round ${signal.round} ${signal.error.code}`
    default:
      return unreachable(signal)
  }
}

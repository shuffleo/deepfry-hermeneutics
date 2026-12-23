import { appendFile, mkdir, readFile } from "node:fs/promises"
import path from "node:path"

export type RoundStatus = "submitted" | "completed" | "failed"

export type RoundRecord = {
  round: number
  prompt: string
  jobId: string
  status: RoundStatus
  model: string
  imageUrl?: string
  localPath?: string
  hash?: string
  width?: number
  height?: number
  error?: { code: string; message?: string }
  submittedAt: string
  completedAt?: string
}

export function logPath(dir: string): string {
  return path.join(dir, "rounds.jsonl")
}

export function parseLog(text: string): RoundRecord[] {
  const records: RoundRecord[] = []
  for (const line of text.split("\n")) {
    const trimmed = line.trim()
    if (!trimmed) continue
    records.push(JSON.parse(trimmed) as RoundRecord)
  }
  return records
}

export async function loadLog(dir: string): Promise<RoundRecord[]> {
  try {
    return parseLog(await readFile(logPath(dir), "utf8"))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
}

export async function appendLog(dir: string, record: RoundRecord): Promise<void> {
  await mkdir(dir, { recursive: true })
  await appendFile(logPath(dir), `${JSON.stringify(record)}\n`)
}

export type ResumeState =
  | { kind: "inflight"; record: RoundRecord }
  | { kind: "failed"; record: RoundRecord }
  | { kind: "next"; round: number; previous?: RoundRecord }

export function resumeState(records: RoundRecord[], firstRound: number): ResumeState {
  if (records.length === 0) return { kind: "next", round: firstRound }
  const last = records[records.length - 1]!
  if (last.status === "submitted") return { kind: "inflight", record: last }
  if (last.status === "failed") return { kind: "failed", record: last }
  return { kind: "next", round: last.round + 1, previous: last }
}

export function padRound(round: number): string {
  return String(round).padStart(3, "0")
}

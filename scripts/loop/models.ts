import { stillPath } from "../media/paths.ts"
import { promptFor } from "./prompts.ts"

export const TARGET_ROUNDS = 365

export type LoopId = "nano-banana-2-lite" | "gpt-image-2" | "krea-3"

export type LoopSpec = {
  id: LoopId
  model: string
  firstRound: number
  seed?: { round: number; file: string }
  input: (args: { round: number; imageUrl?: string }) => Record<string, unknown>
}

function withPrompt(body: Record<string, unknown>, round: number, imageUrl?: string): Record<string, unknown> {
  return imageUrl ? { ...body, prompt: promptFor(round), image_urls: [imageUrl] } : { ...body, prompt: promptFor(round) }
}

export const LOOPS: Record<LoopId, LoopSpec> = {
  "nano-banana-2-lite": {
    id: "nano-banana-2-lite",
    model: "google/nano-banana-flash-lite",
    firstRound: 51,
    seed: { round: 50, file: stillPath(50) },
    input: ({ round, imageUrl }) =>
      withPrompt({ width: 1792, height: 2400 }, round, imageUrl),
  },
  "gpt-image-2": {
    id: "gpt-image-2",
    model: "openai/gpt-image-2",
    firstRound: 1,
    input: ({ round, imageUrl }) =>
      withPrompt({ quality: "high", aspect_ratio: "3:4", resolution: "2K" }, round, imageUrl),
  },
  "krea-3": {
    id: "krea-3",
    model: "krea/krea-3",
    firstRound: 1,
    input: ({ round, imageUrl }) =>
      withPrompt({ aspect_ratio: "3:4", resolution: "2K" }, round, imageUrl),
  },
}

export const LOOP_IDS = Object.keys(LOOPS) as LoopId[]

export function isLoopId(value: string): value is LoopId {
  return value in LOOPS
}

export function plannedRounds(spec: LoopSpec, until: number, count?: number): number[] {
  const start = spec.firstRound
  const end = Math.max(start - 1, until)
  const all: number[] = []
  for (let round = start; round <= end; round++) all.push(round)
  return count === undefined ? all : all.slice(0, count)
}

export const CU_PER_IMAGE: Record<LoopId, { cu: number; estimated: boolean }> = {
  "nano-banana-2-lite": { cu: 25.185185185185187, estimated: false },
  "gpt-image-2": { cu: 127.22222222222223, estimated: true },
  "krea-3": { cu: 35.55555555555556, estimated: true },
}

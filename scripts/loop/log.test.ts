// @vitest-environment node
import { mkdtemp } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { appendLog, loadLog, parseLog, resumeState, type RoundRecord } from "./log"

const submitted = (round: number): RoundRecord => ({
  round,
  prompt: "p",
  jobId: `job-${round}`,
  status: "submitted",
  model: "krea/krea-3",
  submittedAt: "2026-12-21T00:00:00.000Z",
})

describe("parseLog", () => {
  it("skips blank lines", () => {
    expect(parseLog(`${JSON.stringify(submitted(1))}\n\n${JSON.stringify({ ...submitted(1), status: "completed" })}\n`)).toHaveLength(
      2,
    )
  })
})

describe("resumeState", () => {
  it("starts at the first round of an empty log", () => {
    expect(resumeState([], 1)).toEqual({ kind: "next", round: 1 })
    expect(resumeState([], 51)).toEqual({ kind: "next", round: 51 })
  })

  it("polls a submitted job instead of submitting again", () => {
    expect(resumeState([submitted(2)], 1)).toEqual({ kind: "inflight", record: submitted(2) })
  })

  it("stops on failure", () => {
    const record = { ...submitted(3), status: "failed" as const, error: { code: "content_policy" } }
    expect(resumeState([record], 1)).toEqual({ kind: "failed", record })
  })

  it("continues after a completed round", () => {
    const previous = { ...submitted(50), status: "completed" as const, localPath: "/tmp/050.webp" }
    expect(resumeState([previous], 51)).toEqual({ kind: "next", round: 51, previous })
  })
})

describe("loadLog / appendLog", () => {
  it("creates the log on first append and reloads it", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "loop-log-"))
    expect(await loadLog(dir)).toEqual([])
    await appendLog(dir, submitted(1))
    expect(await loadLog(dir)).toEqual([submitted(1)])
  })
})

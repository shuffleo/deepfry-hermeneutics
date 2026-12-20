// @vitest-environment node
import { describe, expect, it } from "vitest"
import type { RoundRecord } from "./log"
import { LOOPS } from "./models"
import { HARDER_PROMPT, SEED_PROMPT } from "./prompts"
import { formatStatus, loopStatus } from "./status"

const submitted = (round: number, extra: Partial<RoundRecord> = {}): RoundRecord => ({
  round,
  prompt: round === 1 ? SEED_PROMPT : HARDER_PROMPT,
  jobId: `job-${round}`,
  status: "submitted",
  model: "krea/krea-3",
  submittedAt: "2026-12-21T00:00:00.000Z",
  ...extra,
})

describe("loopStatus", () => {
  it("reports remaining rounds and the next MCP action without submitting", () => {
    const previous = {
      ...submitted(3),
      status: "completed" as const,
      localPath: "/tmp/003.png",
      width: 1776,
      height: 2368,
    }
    const status = loopStatus({ spec: LOOPS["krea-3"], records: [previous], until: 365 })
    expect(status).toMatchObject({
      id: "krea-3",
      completed: 1,
      remaining: 364,
      until: 365,
      last: { round: 3, path: "/tmp/003.png", size: "1776×2368" },
    })
    expect(status.signal.action).toBe("get_upload_url")
    expect(formatStatus(status)).toContain("next: get_upload_url round 4")
    expect(formatStatus(status)).toContain("1 completed, 364 remaining")
  })

  it("names an inflight job so a relay can poll instead of resubmitting", () => {
    const status = loopStatus({ spec: LOOPS["krea-3"], records: [submitted(8)], until: 365 })
    expect(formatStatus(status)).toContain("next: poll round 8 job-8")
  })
})

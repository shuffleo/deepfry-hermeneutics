// @vitest-environment node
import { describe, expect, it } from "vitest"
import type { RoundRecord } from "./log"
import { LOOPS } from "./models"
import { HARDER_PROMPT, SEED_PROMPT } from "./prompts"
import { nextSignal, resolveRun } from "./signal"

const submitted = (round: number, extra: Partial<RoundRecord> = {}): RoundRecord => ({
  round,
  prompt: round === 1 ? SEED_PROMPT : HARDER_PROMPT,
  jobId: `job-${round}`,
  status: "submitted",
  model: "openai/gpt-image-2",
  submittedAt: "2026-12-21T00:00:00.000Z",
  ...extra,
})

describe("nextSignal", () => {
  it("asks MCP generate_image for GPT round 1 with the seed prompt", () => {
    const signal = nextSignal({ spec: LOOPS["gpt-image-2"], records: [], until: 365 })
    expect(signal).toMatchObject({
      action: "generate_image",
      round: 1,
      model: "openai/gpt-image-2",
      mcp: { tool: "generate_image", sync: false },
      input: { prompt: SEED_PROMPT, quality: "high", aspect_ratio: "3:4", resolution: "2K" },
    })
    if (signal.action === "generate_image") expect(signal.input).not.toHaveProperty("image_urls")
  })

  it("polls an inflight job instead of submitting again", () => {
    const signal = nextSignal({ spec: LOOPS["gpt-image-2"], records: [submitted(1)], until: 365 })
    expect(signal).toMatchObject({ action: "poll", jobId: "job-1", mcp: { tool: "get_job", jobId: "job-1" } })
  })

  it("asks get_upload_url for the last local frame before round 2", () => {
    const previous = { ...submitted(1), status: "completed" as const, localPath: "/tmp/001.webp" }
    const signal = nextSignal({ spec: LOOPS["gpt-image-2"], records: [previous], until: 365 })
    expect(signal).toMatchObject({
      action: "get_upload_url",
      round: 2,
      file: "/tmp/001.webp",
      mcp: { tool: "get_upload_url" },
    })
  })

  it("uses a pending asset URL as image_urls on the next generate", () => {
    const previous = { ...submitted(1), status: "completed" as const, localPath: "/tmp/001.webp" }
    const signal = nextSignal({
      spec: LOOPS["gpt-image-2"],
      records: [previous],
      pending: { round: 2, imageUrl: "https://assets.example/001.webp" },
      until: 365,
    })
    expect(signal).toMatchObject({
      action: "generate_image",
      round: 2,
      input: { prompt: HARDER_PROMPT, image_urls: ["https://assets.example/001.webp"] },
    })
  })

  it("continues Lite from still 50 at round 51", () => {
    const spec = { ...LOOPS["nano-banana-2-lite"], seed: { round: 50, file: "/stills/50.jpeg" } }
    const signal = nextSignal({ spec, records: [], until: 365, count: 1 })
    expect(signal).toMatchObject({ action: "get_upload_url", round: 51, file: "/stills/50.jpeg" })
  })

  it("stops after --count completed rounds, and on failure", () => {
    const done = { ...submitted(1), status: "completed" as const, localPath: "/tmp/001.webp" }
    expect(nextSignal({ spec: LOOPS["gpt-image-2"], records: [done], until: 365, count: 1 }).action).toBe("done")
    const failed = { ...submitted(1), status: "failed" as const, error: { code: "content_policy" } }
    expect(nextSignal({ spec: LOOPS["krea-3"], records: [failed], until: 365 })).toMatchObject({
      action: "failed",
      error: { code: "content_policy" },
    })
  })
})

describe("resolveRun", () => {
  it("keeps a saved --count until --rounds starts a full run", () => {
    const saved = { until: 365, count: 2 }
    expect(resolveRun(saved, { until: 365, roundsSet: false, countSet: false })).toEqual(saved)
    expect(resolveRun(saved, { until: 365, roundsSet: true, countSet: false })).toEqual({ until: 365 })
    expect(resolveRun(saved, { until: 365, roundsSet: false, count: 15, countSet: true })).toEqual({
      until: 365,
      count: 15,
    })
  })
})

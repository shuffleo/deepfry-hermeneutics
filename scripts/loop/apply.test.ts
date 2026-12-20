// @vitest-environment node
import { mkdtemp } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { recordComplete, recordFailed, recordSubmitted, recordUploaded } from "./apply"
import { loadLog } from "./log"
import { LOOPS } from "./models"
import { nextSignal } from "./signal"

const now = () => new Date("2026-12-21T00:00:00.000Z")

async function jpegFetch(): Promise<Response> {
  const bytes = await sharp({ create: { width: 8, height: 10, channels: 3, background: "#cc2200" } })
    .jpeg()
    .toBuffer()
  return new Response(bytes, { headers: { "content-type": "image/jpeg" } })
}

describe("recordSubmitted / recordComplete / recordUploaded", () => {
  it("walks GPT round 1 then uploads before round 2", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "loop-apply-"))
    const spec = LOOPS["gpt-image-2"]
    const opts = { until: 2, now }

    expect(nextSignal({ spec, records: [], until: 2 }).action).toBe("generate_image")
    const poll = await recordSubmitted(spec, dir, "job-1", opts)
    expect(poll).toMatchObject({ action: "poll", jobId: "job-1" })

    const { signal, record } = await recordComplete(spec, dir, "https://gen.krea.ai/1.jpeg", {
      ...opts,
      fetch: async () => jpegFetch(),
    })
    expect(record.round).toBe(1)
    expect(record.width).toBe(8)
    expect(record.localPath).toMatch(/001\.jpeg$/)
    expect(signal).toMatchObject({ action: "get_upload_url", round: 2, file: record.localPath })

    const generate = await recordUploaded(spec, dir, "https://assets.example/001.jpeg", opts)
    expect(generate).toMatchObject({
      action: "generate_image",
      round: 2,
      input: { image_urls: ["https://assets.example/001.jpeg"] },
    })
  })

  it("stops on failure so the next round is not billed", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "loop-fail-"))
    const spec = LOOPS["krea-3"]
    await recordSubmitted(spec, dir, "job-1", { until: 365, now })
    const signal = await recordFailed(spec, dir, { code: "content_policy" }, { until: 365, now })
    expect(signal).toMatchObject({ action: "failed", error: { code: "content_policy" } })
    expect((await loadLog(dir)).at(-1)?.error?.code).toBe("content_policy")
  })
})

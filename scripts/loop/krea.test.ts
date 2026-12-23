// @vitest-environment node
import { describe, expect, it } from "vitest"
import { assetUrl, downloadFile, extensionFor } from "./krea"
import { mkdtemp, readFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"

describe("extensionFor", () => {
  it("prefers the content type, then the URL path", () => {
    expect(extensionFor("https://gen.krea.ai/x", "image/webp")).toBe(".webp")
    expect(extensionFor("https://gen.krea.ai/x.jpeg", "application/octet-stream")).toBe(".jpeg")
    expect(extensionFor("https://gen.krea.ai/x")).toBe(".png")
  })
})

describe("assetUrl", () => {
  it("reads image_url from a get_upload_url POST body", () => {
    expect(assetUrl(JSON.stringify({ image_url: "https://assets.example/a.webp" }))).toBe("https://assets.example/a.webp")
    expect(assetUrl(JSON.stringify({ url: "https://assets.example/b.webp" }))).toBe("https://assets.example/b.webp")
  })

  it("accepts a bare URL when the POST body is not JSON", () => {
    expect(assetUrl("https://app-uploads.krea.ai/seed-50.png\n")).toBe("https://app-uploads.krea.ai/seed-50.png")
  })
})

describe("downloadFile", () => {
  it("retries 429 and writes the bytes", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "loop-dl-"))
    const dest = path.join(dir, "001")
    const sleeps: number[] = []
    const statuses = [429, 200]
    const file = await downloadFile("https://gen.krea.ai/x.jpeg", dest, {
      sleep: async (ms) => {
        sleeps.push(ms)
      },
      fetch: async () => {
        const status = statuses.shift() ?? 200
        return new Response(status === 200 ? Buffer.from("hi") : "slow", {
          status,
          headers: status === 429 ? { "retry-after": "2" } : { "content-type": "image/jpeg" },
        })
      },
    })
    expect(sleeps).toEqual([2000])
    expect(file).toMatch(/001\.jpeg$/)
    expect(await readFile(file, "utf8")).toBe("hi")
  })
})

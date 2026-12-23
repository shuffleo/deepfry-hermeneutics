import { readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"
import { backoffMs, retryAfterSeconds } from "./backoff.ts"

const MAX_RETRIES = 8

export class DownloadError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`download ${status}: ${body}`)
    this.name = "DownloadError"
  }
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export async function downloadFile(
  url: string,
  dest: string,
  opts: { fetch?: FetchLike; sleep?: (ms: number) => Promise<void> } = {},
): Promise<string> {
  const fetchImpl = opts.fetch ?? fetch
  const sleep = opts.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
  const response = await request(fetchImpl, sleep, url)
  if (!response.ok) throw new DownloadError(response.status, await response.text())
  const ext = extensionFor(url, response.headers.get("content-type"))
  const file = dest.endsWith(ext) ? dest : `${dest}${ext}`
  const part = `${file}.part`
  await writeFile(part, Buffer.from(await response.arrayBuffer()))
  await rename(part, file)
  return file
}

export async function postPresign(
  uploadUrl: string,
  file: string,
  opts: { fetch?: FetchLike; sleep?: (ms: number) => Promise<void> } = {},
): Promise<string> {
  const fetchImpl = opts.fetch ?? fetch
  const sleep = opts.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
  const bytes = await readFile(file)
  const form = new FormData()
  form.append("file", new Blob([bytes], { type: mimeFor(file) }), path.basename(file))
  const response = await request(fetchImpl, sleep, uploadUrl, { method: "POST", body: form })
  const body = await response.text()
  if (!response.ok) throw new DownloadError(response.status, body)
  return assetUrl(body)
}

export function assetUrl(body: string): string {
  const trimmed = body.trim()
  if (/^https?:\/\//.test(trimmed)) return trimmed
  const parsed = JSON.parse(trimmed) as { image_url?: string; url?: string; asset_url?: string }
  const url = parsed.image_url ?? parsed.url ?? parsed.asset_url
  if (!url) throw new Error(`upload response had no asset URL: ${body}`)
  return url
}

export function extensionFor(url: string, contentType?: string | null): string {
  const fromType = contentType?.split(";")[0]?.trim()
  if (fromType === "image/jpeg") return ".jpeg"
  if (fromType === "image/png") return ".png"
  if (fromType === "image/webp") return ".webp"
  const pathname = new URL(url).pathname
  const ext = path.extname(pathname).toLowerCase()
  if (ext === ".jpg" || ext === ".jpeg") return ".jpeg"
  if (ext === ".png" || ext === ".webp") return ext
  return ".png"
}

async function request(
  fetchImpl: FetchLike,
  sleep: (ms: number) => Promise<void>,
  url: string,
  init?: RequestInit,
  attempt = 0,
): Promise<Response> {
  const response = await fetchImpl(url, init)
  if (response.status !== 429) return response
  if (attempt >= MAX_RETRIES) throw new DownloadError(429, await response.text())
  await sleep(backoffMs(attempt, retryAfterSeconds(response.headers.get("retry-after"))))
  return request(fetchImpl, sleep, url, init, attempt + 1)
}

function mimeFor(file: string): string {
  const ext = path.extname(file).toLowerCase()
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg"
  if (ext === ".webp") return "image/webp"
  if (ext === ".png") return "image/png"
  return "application/octet-stream"
}

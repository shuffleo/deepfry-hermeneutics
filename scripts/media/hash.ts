import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"

export function sha256(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex")
}

export async function sha256File(file: string): Promise<string> {
  return sha256(await readFile(file))
}

// The 8-character content hash in every public media file name.
export function hash8(data: Uint8Array): string {
  return sha256(data).slice(0, 8)
}

// A cache key from everything that decides an output's bytes.
export function cacheKey(...parts: unknown[]): string {
  return sha256(JSON.stringify(parts)).slice(0, 32)
}

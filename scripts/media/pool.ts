import os from "node:os"

// Up to four at a time: sharp threads itself too, and four cores is what CI and Pages give a build.
export const POOL = Math.max(1, Math.min(4, os.availableParallelism()))
// x264 threads itself, and a reversed clip holds all its frames, so two encodes at a time.
export const ENCODE_POOL = 2

export async function pool<T, R>(items: T[], size: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i]!, i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker))
  return out
}

// MD5: a zoom frame is read as it arrives and decoded on a worker. Gathered whole into a Blob, or read back for
// createImageBitmap, a native-size file costs a throttled phone frames in the middle of a pinch on the main thread; its
// chunks and the decoded bitmap cross over transferred, without a copy. Without a worker, or with one that cannot
// start, it decodes here.
type Job = { chunks: Uint8Array<ArrayBuffer>[]; resolve(bitmap: ImageBitmap): void; reject(e: unknown): void }
type Reply = { id: number; bitmap: ImageBitmap } | { id: number; error: string }

let worker: Worker | null | undefined
let nextId = 0
const jobs = new Map<number, Job>()

const here = (job: Job) => createImageBitmap(new Blob(job.chunks)).then(job.resolve, job.reject)

const workerOf = (): Worker | null => {
  if (worker !== undefined) return worker
  if (typeof Worker === "undefined") return (worker = null)
  const w = new Worker(new URL("./decode.worker.ts", import.meta.url), { type: "module" })
  w.onmessage = (e: MessageEvent<Reply>) => {
    const job = jobs.get(e.data.id)
    if (!job) return
    jobs.delete(e.data.id)
    if ("bitmap" in e.data) job.resolve(e.data.bitmap)
    else job.reject(new Error(e.data.error))
  }
  w.onerror = () => {
    worker = null
    w.terminate()
    for (const job of jobs.values()) void here(job)
    jobs.clear()
  }
  return (worker = w)
}

export async function fetchChunks(url: string, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>[]> {
  const res = await fetch(url, { signal })
  if (!res.ok || !res.body) throw new Error(`${res.status} ${res.statusText}`)
  const chunks: Uint8Array<ArrayBuffer>[] = []
  for (const reader = res.body.getReader(); ; ) {
    const { done, value } = await reader.read()
    if (done) return chunks
    chunks.push(value)
  }
}

export function decodeOffThread(chunks: Uint8Array<ArrayBuffer>[]): Promise<ImageBitmap> {
  return new Promise((resolve, reject) => {
    const job = { chunks, resolve, reject }
    const w = workerOf()
    if (!w) return void here(job)
    const id = nextId++
    jobs.set(id, job)
    w.postMessage({ id, chunks }, { transfer: [...new Set(chunks.map((c) => c.buffer))] })
  })
}

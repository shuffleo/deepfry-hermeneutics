// The zoom tier's decoder, for decodeOffThread.ts.
self.onmessage = (e: MessageEvent<{ id: number; chunks: Uint8Array<ArrayBuffer>[] }>) => {
  const { id, chunks } = e.data
  createImageBitmap(new Blob(chunks)).then(
    (bitmap) => self.postMessage({ id, bitmap }, { transfer: [bitmap] }),
    (err: unknown) => self.postMessage({ id, error: String(err) }),
  )
}

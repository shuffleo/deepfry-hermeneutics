import assert from "node:assert/strict"
import { test } from "node:test"
import worker from "../worker.js"

const key = "media/hk.krea/frames/01.thumb.deadbeef.webp"
const request = (path, options) => new Request(`https://test.example/${path}`, options)

test("serves only published image tiers from R2 with immutable headers", async () => {
  const reads = []
  const object = {
    body: "webp bytes",
    size: 10,
    httpEtag: '"example"',
  }
  const env = {
    MEDIA: {
      async get(key) { reads.push(key); return object },
      async head(key) { reads.push(key); return object },
    },
  }
  const get = await worker.fetch(request(key), env)
  assert.equal(get.status, 200)
  assert.equal(await get.text(), "webp bytes")
  assert.equal(get.headers.get("content-type"), "image/webp")
  assert.equal(get.headers.get("cache-control"), "public, max-age=31536000, immutable")
  assert.equal(get.headers.get("etag"), '"example"')
  assert.equal((await worker.fetch(request(key, { method: "HEAD" }), env)).body, null)
  for (const path of ["media/originals/hk.krea/01.png", "media/hk.krea/registry.json", "media/hk.krea/frames/01.png"]) {
    assert.equal((await worker.fetch(request(path), env)).status, 404)
  }
  assert.equal((await worker.fetch(request(key, { method: "PUT" }), env)).status, 404)
  assert.deepEqual(reads, [key, key])
})

test("does not cache a missing R2 frame", async () => {
  const response = await worker.fetch(request(key), { MEDIA: { get: async () => null } })
  assert.equal(response.status, 404)
  assert.equal(response.headers.get("cache-control"), "no-store")
})

test("branch previews forward only published image GETs and HEADs", async () => {
  const reads = []
  const env = {
    PREVIEW_MEDIA: {
      async fetch(request) {
        reads.push([request.method, new URL(request.url).pathname])
        return new Response(request.method === "HEAD" ? null : "webp bytes", {
          headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
        })
      },
    },
  }
  const get = await worker.fetch(request(key), env)
  assert.equal(await get.text(), "webp bytes")
  assert.equal(get.headers.get("cache-control"), "public, max-age=31536000, immutable")
  assert.equal((await worker.fetch(request(key, { method: "HEAD" }), env)).status, 200)
  assert.equal((await worker.fetch(request(key, { method: "PUT" }), env)).status, 404)
  assert.equal((await worker.fetch(request("originals/hk.krea/private/01.png"), env)).status, 404)
  assert.deepEqual(reads, [["GET", `/${key}`], ["HEAD", `/${key}`]])
})

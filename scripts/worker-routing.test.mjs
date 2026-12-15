import assert from "node:assert/strict"
import { after, test } from "node:test"
import { request } from "@playwright/test"

const client = await request.newContext({
  baseURL: process.env.WORKER_URL ?? "http://127.0.0.1:8787",
  maxRedirects: 0,
})
after(() => client.dispose())

const missingScript = "/assets/routing-check-missing-deadbeef.js"
const navigation = { "Sec-Fetch-Mode": "navigate", Accept: "text/html" }
const script = { "Sec-Fetch-Mode": "cors", Accept: "*/*" }

test("missing JS returns a non-cacheable, non-HTML 404", async () => {
  for (const headers of [script, navigation]) {
    const response = await client.get(missingScript, { headers })
    assert.equal(response.status(), 404)
    assert.match(response.headers()["content-type"], /^text\/plain\b/i)
    assert.equal(response.headers()["cache-control"], "no-store")
  }
})

test("the built entry script is JavaScript and immutable", async () => {
  const index = await client.get("/")
  assert.equal(index.status(), 200)
  const entry = (await index.text()).match(/<script\b[^>]*\bsrc="(\/assets\/[^"]+\.js)"/)
  assert.ok(entry, "index should reference the built entry script")
  const response = await client.get(entry[1], { headers: script })
  assert.equal(response.status(), 200)
  assert.match(response.headers()["content-type"], /^(?:application|text)\/javascript\b/i)
  assert.equal(response.headers()["cache-control"], "public, max-age=31536000, immutable")
})

test("HTML navigation falls back to the revalidating app shell", async () => {
  const index = await client.get("/")
  const route = "/routing-check/deep-link"
  const response = await client.get(route, { headers: navigation })
  assert.equal(response.status(), 200)
  assert.match(response.headers()["content-type"], /^text\/html\b/i)
  assert.equal(response.headers()["cache-control"], "public, max-age=0, must-revalidate")
  assert.match(response.headers().vary, /\bSec-Fetch-Mode\b/i)
  assert.match(response.headers().vary, /\bAccept\b/i)
  assert.equal(await response.text(), await index.text())
  assert.equal((await client.get(route, { headers: { Accept: "text/html" } })).status(), 200)
  assert.equal((await client.get(route, { headers: script })).status(), 404)
})

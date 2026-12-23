import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { devChunks, readChunkReport, type ChunkReport } from "../vite-plugins/chunk-report"
import { DEV_PUBLIC, PRODUCTION_OUT_DIR, PRODUCTION_URL } from "../vite-plugins/launch"
import { DEFAULTS } from "../src/settings/file"
import { expect, test } from "./fixtures"

const ROOT = path.resolve(import.meta.dirname, "..")

// What developer mode leaves in a bundle. Each marker is checked against the preview build too, so a marker that
// stops matching what the library emits fails here instead of passing for nothing.
const MARKERS = [
  { name: "Tweakpane", test: /tp-rotv|tweakpane/i, inPreview: true },
  { name: "Stats.js", test: /opacity:0\.9;z-index:10000/, inPreview: true },
  { name: "Record", test: /["'`]Record( finding)?["'`]/, inPreview: false },
  { name: "the dev-write endpoint", test: /\/__dev\//, inPreview: false },
]
// Modules only developer mode, the demo pages or the Theatre studio load.
const DEV_ONLY = /^(src\/dev\/(?:ContactSheet|AnalysisPage)\.tsx|src\/demo\/|node_modules\/@theatre\/studio\/)/
const DEV_PAGES = ["/dev/", "/dev/contact-sheet/", "/dev/analysis/", "/demo/", "/demo/reel/", "/demo/outro/", "/probe/"]

function files(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(js|css|html)$/.test(e.name))
    .map((e) => path.join(e.parentPath, e.name))
}

function bundle(outDir: string): string {
  return files(path.join(ROOT, outDir))
    .map((f) => readFileSync(f, "utf8"))
    .join("\n")
}

test.describe("@launch production build", () => {
  test.use({ baseURL: PRODUCTION_URL })

  let chunks: ChunkReport[]
  test.beforeAll(() => {
    chunks = readChunkReport(ROOT, PRODUCTION_OUT_DIR)
  })

  test("without the flag, production uses defaults and requests no dev chunks", async ({ page, settings }) => {
    const requested: string[] = []
    page.on("request", (r) => requested.push(new URL(r.url()).pathname))
    await settings({ "look.keyL": 0.5, "dev.paneOpen": true }, { devmode: false, tools: true })
    await expect(page.getByRole("heading", { level: 1, name: "Deepfry Hermeneutics" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Developer mode" })).toHaveCount(0)
    await expect(page.locator("[data-dev]")).toHaveCount(0)
    const keyL = await page.locator('[data-skin="hardware"]').first().evaluate(el => Number(getComputedStyle(el).getPropertyValue("--theme-l")))
    expect(keyL).toBe(DEFAULTS["look.keyL"])
    const dev = new Set(devChunks(chunks).map(c => `/${c.file}`))
    expect(dev.size).toBeGreaterThan(0)
    expect(requested.filter(p => dev.has(p))).toEqual([])
  })

  test("?devmode=true enables the production Tweakpane and local settings", async ({ page, settings }) => {
    await settings({ "look.keyL": 0.5, "dev.paneOpen": true }, { devmode: true, tools: true })
    await expect(page.getByRole("button", { name: "Developer mode", pressed: true })).toBeVisible()
    await expect(page.getByText("VCR display", { exact: true })).toBeVisible()
    const keyL = await page.locator('[data-skin="hardware"]').first().evaluate(el => Number(getComputedStyle(el).getPropertyValue("--theme-l")))
    expect(keyL).toBe(0.5)
    await expect(page.getByRole("button", { name: "Save as defaults", exact: true })).toHaveCount(0)
  })

  for (const at of DEV_PAGES) {
    test(`${at} is a 404 or the analyzer`, async ({ page, request }) => {
      const res = await request.get(at)
      if (res.status() !== 404) {
        expect(res.status()).toBe(200)
        expect(await res.text()).toBe(await (await request.get("/")).text())
        await page.goto(`${at}?intro=skip`)
        await expect(page.getByRole("heading", { level: 1, name: "Deepfry Hermeneutics" })).toBeVisible()
        await expect(page.locator("[data-view]")).toBeVisible()
      }
    })
  }

  test("the bundle keeps lazy developer tooling but no standalone authoring pages or demos", () => {
    expect(devChunks(chunks).length).toBeGreaterThan(0)
    expect(chunks.flatMap((c) => c.modules.filter((m) => DEV_ONLY.test(m)))).toEqual([])
    const top = readdirSync(path.join(ROOT, PRODUCTION_OUT_DIR))
    expect(top.filter((d) => [...DEV_PUBLIC, "demo"].includes(d))).toEqual([])
  })
})

test.describe("@launch preview build", () => {
  test("?devmode=true finds the key", async ({ page, open }) => {
    await open({ devmode: "true" })
    await expect(page.getByRole("heading", { level: 1, name: "Deepfry Hermeneutics" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Developer mode" })).toBeVisible()
  })

  test("its bundle carries the developer tools and standalone authoring pages", () => {
    const text = bundle("dist")
    expect(MARKERS.filter((m) => m.inPreview && !m.test.test(text)).map((m) => m.name)).toEqual([])
    expect(devChunks(readChunkReport(ROOT)).length).toBeGreaterThan(0)
  })
})

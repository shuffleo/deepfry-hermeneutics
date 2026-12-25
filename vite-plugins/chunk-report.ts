import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import type { Plugin } from "vite"

export type ChunkReport = {
  file: string
  name: string
  isEntry: boolean
  isDynamicEntry: boolean
  imports: string[]
  dynamicImports: string[]
  css: string[]
  modules: string[]
}

// Kept out of dist so the deploy never publishes module paths. One report per output directory, so the production
// build beside dist (vite-plugins/launch.ts) leaves dist's report alone.
export function chunkReportPath(outDir = "dist"): string {
  return outDir === "dist" ? "node_modules/.tmp/chunks.json" : `node_modules/.tmp/chunks.${path.basename(outDir)}.json`
}

export function chunkReport(): Plugin {
  let root = process.cwd()
  let report = chunkReportPath()
  return {
    name: "hk:chunk-report",
    apply: "build",
    configResolved(config) {
      root = config.root
      report = chunkReportPath(config.build.outDir)
    },
    generateBundle(_options, bundle) {
      const chunks: ChunkReport[] = []
      for (const output of Object.values(bundle)) {
        if (output.type !== "chunk") continue
        const meta = (output as { viteMetadata?: { importedCss?: Set<string> } }).viteMetadata
        chunks.push({
          file: output.fileName,
          name: output.name,
          isEntry: output.isEntry,
          isDynamicEntry: output.isDynamicEntry,
          imports: [...output.imports],
          dynamicImports: [...output.dynamicImports],
          css: [...(meta?.importedCss ?? [])],
          modules: output.moduleIds.map((id) => normalize(root, id)),
        })
      }
      chunks.sort((a, b) => a.file.localeCompare(b.file))
      const out = path.join(root, report)
      mkdirSync(path.dirname(out), { recursive: true })
      writeFileSync(out, JSON.stringify(chunks, null, 2))
    },
  }
}

export function readChunkReport(root: string, outDir = "dist"): ChunkReport[] {
  return JSON.parse(readFileSync(path.join(root, chunkReportPath(outDir)), "utf8")) as ChunkReport[]
}

// The site's entry chunk and every chunk it imports statically: what the first paint downloads. The demo pages are
// entries of their own.
export function initialChunks(chunks: ChunkReport[]): ChunkReport[] {
  return staticClosure(chunks, chunks.filter((c) => c.isEntry && c.name === "index"))
}

// The given chunks and every chunk they import statically.
export function staticClosure(chunks: ChunkReport[], from: ChunkReport[]): ChunkReport[] {
  const byFile = new Map(chunks.map((c) => [c.file, c]))
  const seen = new Set<string>()
  const visit = (file: string) => {
    if (seen.has(file)) return
    seen.add(file)
    for (const dep of byFile.get(file)?.imports ?? []) visit(dep)
  }
  for (const c of from) visit(c.file)
  return [...seen].map((f) => byFile.get(f)!)
}

// Chunks only developer mode loads: anything from src/dev other than the flag, Tweakpane or Stats.js.
export const DEV_MODULE = /^(src\/dev\/(?!flag\.ts$)|node_modules\/(tweakpane|@tweakpane|stats\.js)\/)/

export function devChunks(chunks: ChunkReport[]): ChunkReport[] {
  return chunks.filter((c) => c.modules.some((m) => DEV_MODULE.test(m)))
}

function normalize(root: string, id: string) {
  const clean = id.replace(/^\0/, "").split("?")[0]!.replaceAll("\\", "/")
  const nm = clean.lastIndexOf("/node_modules/")
  if (nm !== -1) return clean.slice(nm + 1)
  return path.isAbsolute(clean) ? path.relative(root, clean).replaceAll("\\", "/") : clean
}

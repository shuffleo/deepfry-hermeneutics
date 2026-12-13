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

export const CHUNK_REPORT = ".vite/chunks.json"

export function chunkReport(): Plugin {
  let root = process.cwd()
  return {
    name: "hk:chunk-report",
    apply: "build",
    configResolved(config) {
      root = config.root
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
      this.emitFile({ type: "asset", fileName: CHUNK_REPORT, source: JSON.stringify(chunks, null, 2) })
    },
  }
}

function normalize(root: string, id: string) {
  const clean = id.replace(/^\0/, "").split("?")[0]!
  const nm = clean.lastIndexOf("/node_modules/")
  if (nm !== -1) return clean.slice(nm + 1)
  return path.isAbsolute(clean) ? path.relative(root, clean) : clean
}

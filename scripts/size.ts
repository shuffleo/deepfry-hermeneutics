// pnpm size: the gzip size of the JS that first paint downloads, what must stay out of it, the intro's CSS and the
// editor's.
import { readFileSync } from "node:fs"
import path from "node:path"
import { gzipSync } from "node:zlib"
import { initialChunks, readChunkReport, staticClosure, type ChunkReport } from "../vite-plugins/chunk-report"

const LIMIT_KB = 120
const INTRO_CSS_LIMIT_KB = 15
const EDITOR_CSS_LIMIT_KB = 60
const EDITOR = "src/app/Editor.tsx"
const OUTSIDE_INITIAL = [
  { name: "three.js", test: /^node_modules\/three\// },
  { name: "Tweakpane", test: /^node_modules\/(tweakpane|@tweakpane)\// },
  { name: "Stats.js", test: /^node_modules\/stats\.js\// },
  { name: "Theatre", test: /^node_modules\/@theatre\// },
  { name: "GSAP", test: /^node_modules\/gsap\// },
  { name: "ui-sdk", test: /^node_modules\/@ui-sdk\// },
  { name: "the kit", test: /^src\/kit\// },
  { name: "developer mode", test: /^src\/dev\/(?!flag\.ts$)/ },
]
const KIT_CSS = /data-skin=["']?hardware|Spec Mono/

const root = path.resolve(import.meta.dirname, "..")
const chunks = readChunkReport(root)
const initial = initialChunks(chunks)
const problems: string[] = []

let total = 0
for (const c of initial) {
  const kb = gzipSync(readFileSync(path.join(root, "dist", c.file))).length / 1024
  total += kb
  console.log(`${kb.toFixed(1).padStart(7)} KB  ${c.file}`)
  for (const rule of OUTSIDE_INITIAL) {
    const hits = c.modules.filter((m) => rule.test.test(m))
    if (hits.length) problems.push(`${rule.name} is in the initial chunk ${c.file}: ${hits.slice(0, 3).join(", ")}`)
  }
  const kitCss = c.css.filter((f) => KIT_CSS.test(readFileSync(path.join(root, "dist", f), "utf8")))
  if (kitCss.length) problems.push(`kit CSS is linked from the initial chunk ${c.file}: ${kitCss.join(", ")}`)
}
console.log(`${total.toFixed(1).padStart(7)} KB  initial JS, gzip (limit ${LIMIT_KB} KB)`)
if (total > LIMIT_KB) problems.push(`the initial JS is ${total.toFixed(1)} KB gzip, above ${LIMIT_KB} KB`)

function cssOf(label: string, from: ChunkReport[], limitKb: number) {
  let kb = 0
  for (const f of new Set(from.flatMap((c) => c.css))) {
    const size = gzipSync(readFileSync(path.join(root, "dist", f))).length / 1024
    kb += size
    console.log(`${size.toFixed(1).padStart(7)} KB  ${f}`)
  }
  console.log(`${kb.toFixed(1).padStart(7)} KB  ${label} CSS, gzip (limit ${limitKb} KB)`)
  if (kb > limitKb) problems.push(`the ${label} CSS is ${kb.toFixed(1)} KB gzip, above ${limitKb} KB`)
}

// The intro's first frame links the initial CSS only.
cssOf("intro", initial, INTRO_CSS_LIMIT_KB)

// Everything the editor's first frame links: the initial CSS and the CSS of the editor chunk and its static imports.
const editor = chunks.filter((c) => c.modules.includes(EDITOR))
if (!editor.length) problems.push(`no chunk holds ${EDITOR}`)
cssOf("editor", [...new Set([...initial, ...staticClosure(chunks, editor)])], EDITOR_CSS_LIMIT_KB)

if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`)
  process.exit(1)
}

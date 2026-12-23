// Materialize published pixels for local or CI browser tests. Workers serve
// the same paths from R2 and do not need to hydrate them during a build.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"
import { loadViews } from "./media/build"
import { publishedFrames } from "./media/catalog"
import { hash8 } from "./media/hash"
import { MEDIA_DIR } from "./media/paths"
import { pool } from "./media/pool"

const origin = new URL(process.argv[2] ?? "https://deepfry-hermeneutics.shuffleo.workers.dev")
if (origin.protocol !== "https:" && origin.hostname !== "127.0.0.1") throw new Error("Provide an HTTPS media origin")
const views = (await loadViews(false)).filter(v => !v.view.V_From)
const catalogs = await Promise.all(views.map(publishedFrames))
const keys = [...new Set(catalogs.flat(2).flatMap(f => Object.values(f.F_Src)))]
await pool(keys, 12, async (key) => {
  const file = path.join(MEDIA_DIR, key)
  const digest = key.split(".").at(-2)
  const present = await readFile(file).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error
  })
  if (present && hash8(present) === digest) return
  const response = await fetch(new URL(`/media/${key}`, origin), { signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(`${key}: media download returned HTTP ${response.status}`)
  const data = new Uint8Array(await response.arrayBuffer())
  if (hash8(data) !== digest) throw new Error(`${key}: published file does not match the catalog`)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(`${file}.tmp`, data)
  await rename(`${file}.tmp`, file)
})
console.log(`Verified ${keys.length} published web tiers from ${origin.origin}`)

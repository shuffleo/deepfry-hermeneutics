import { execFile } from "node:child_process"
import { mkdtemp, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { setTimeout as delay } from "node:timers/promises"
import { promisify } from "node:util"
import { publishedFrames } from "./media/catalog"
import { loadContent, masterPaths } from "./media/content"
import { sha256File } from "./media/hash"
import { MEDIA_DIR, pad } from "./media/paths"
import { pool } from "./media/pool"

const exec = promisify(execFile)
const bucket = "deepfry-hermeneutics-media"
const key = process.argv[2]
if (!key || !/^[a-z0-9-]+\.[a-z0-9-]+$/.test(key)) throw new Error("Usage: upload-r2-media.ts <view-key>")
const content = await loadContent(key)
if (content.view.V_From) throw new Error("Upload the original source view")
const frames = await publishedFrames(content)
const masters = masterPaths(content)
const objects = frames.flatMap((f, index) => {
  const master = masters[index]!
  const ext = path.extname(master)
  return [
    { key: `originals/${key}/${f.F_Hash}/${pad(index + 1)}${ext}`, file: master, hash: f.F_Hash, type: ext === ".png" ? "image/png" : "image/jpeg" },
    ...Object.values(f.F_Src).map(src => ({
      key: `media/${src}`, file: path.join(MEDIA_DIR, src), hash: src.split(".").at(-2)!, type: "image/webp",
    })),
  ]
})

async function wrangler(command: string, object: string, args: string[] = []) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await exec("corepack", ["pnpm", "dlx", "wrangler@4.173.1", "r2", "object", command, `${bucket}/${object}`, "--remote", ...args],
        { timeout: 120000, maxBuffer: 1024 * 1024 })
    } catch (error) {
      // Parallel Wrangler processes can hit a brief 401 when their OAuth session refreshes.
      if (attempt === 3 || !/401:\s*Unauthorized|429|502|503|504|timeout|ECONNRESET|fetch failed/i.test(String(error))) throw error
      await delay(1000 * 2 ** (attempt - 1) + Math.random() * 500)
    }
  }
}
let verified = 0
await pool(objects, 6, async (object) => {
  const digest = await sha256File(object.file)
  if (!digest.startsWith(object.hash)) throw new Error(`${object.file}: local bytes do not match the catalog`)
  const dir = await mkdtemp(path.join(os.tmpdir(), "hkm-r2-"))
  try {
    const copy = path.join(dir, "object")
    const matches = async () => {
      try {
        await wrangler("get", object.key, ["--file", copy])
      } catch (error) {
        if (!/specified key does not exist|NoSuchKey/i.test(String(error))) throw error
        return false
      }
      if (await sha256File(copy) !== digest) throw new Error(`${object.key}: refusing to overwrite different remote bytes`)
      return true
    }
    if (!(await matches())) {
      await wrangler("put", object.key, ["--file", object.file, "--content-type", object.type])
      if (!(await matches())) throw new Error(`${object.key}: no object returned after upload`)
    }
    verified++
    if (verified % 50 === 0 || verified === objects.length) console.log(`${key}: ${verified}/${objects.length} objects verified in R2`)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

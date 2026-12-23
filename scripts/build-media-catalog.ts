import { readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"
import { deriveViews } from "./media/build"
import { validateCatalog } from "./media/catalog"
import { loadContent, masterPaths } from "./media/content"
import { CONTENT_DIR, MEDIA_DIR } from "./media/paths"
import { budgetsFor } from "./media/tiers"
import { verifyStills } from "./media/verify"

const key = process.argv[2]
if (!key || !/^[a-z0-9-]+\.[a-z0-9-]+$/.test(key)) throw new Error("Usage: build-media-catalog.ts <view-key>")
const content = await loadContent(key)
if (content.view.V_From) throw new Error("Build the original source view's catalog")
const frames = (await deriveViews([content])).get(key)!
const report = await verifyStills({ view: content.view, frames, masters: masterPaths(content), mediaDir: MEDIA_DIR, budgets: budgetsFor(key, frames.length) })
if (report.issues.length) throw new Error(report.issues.join("\n"))
const catalog = frames.map(({ F_Round, F_NatW, F_NatH, F_Hash, F_Src }) => ({ F_Round, F_NatW, F_NatH, F_Hash, F_Src }))
const register = JSON.parse(await readFile(path.join(CONTENT_DIR, key, "import.json"), "utf8"))
validateCatalog(key, content.view.V_Rounds, catalog, register.frames)
const file = path.join(CONTENT_DIR, key, "media-frames.json")
await writeFile(`${file}.tmp`, `[\n${catalog.map(f => JSON.stringify(f)).join(",\n")}\n]\n`)
await rename(`${file}.tmp`, file)
console.log(`${key}: ${frames.length} source frames and ${frames.length * 4} verified web tiers`)

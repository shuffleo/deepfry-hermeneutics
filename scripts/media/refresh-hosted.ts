// Rebuild data manifests against an existing verified media tree, retaining image hashes.
import { createHash } from "node:crypto"
import { readFile, writeFile, unlink } from "node:fs/promises"
import path from "node:path"
import { loadContent } from "./content"
import { buildManifest } from "./manifest"
import type { Registry, Frame } from "../../src/model/types"
const media = process.argv[2]
if (!media) throw new Error("Pass the hosted media directory")
const registryPath = path.join(media, "registry.json")
const registry = JSON.parse(await readFile(registryPath, "utf8")) as Registry
for (const entry of registry.views) {
  const oldPath = path.join(media, entry.V_Manifest)
  const previous = JSON.parse(await readFile(oldPath, "utf8")) as { frames: Frame[] }
  const next = buildManifest(await loadContent(entry.V_Key), previous.frames)
  const json = JSON.stringify(next, null, 2) + "\n"
  const digest = createHash("sha256").update(json).digest("hex").slice(0, 8)
  const rel = `${entry.V_Key}/manifest.${digest}.json`
  await writeFile(path.join(media, rel), json)
  if (rel !== entry.V_Manifest) await unlink(oldPath)
  entry.V_Manifest = rel
  console.log(entry.V_Key, rel, next.measures.map(m => `${m.G_Id}:${m.G_Values.length}`).join(", "))
}
await writeFile(registryPath, JSON.stringify(registry, null, 2) + "\n")

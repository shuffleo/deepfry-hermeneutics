import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import type { ViewContent } from "../../src/model/schema"
import type { Frame, RegistryView } from "../../src/model/types"
import { isTestView, listViewKeys, loadClips, loadContent, loadContentRegistry, masterPaths, sourceKey } from "./content"
import { deriveFrame, exists } from "./derive"
import { hash8 } from "./hash"
import { buildManifest, buildRegistry } from "./manifest"
import { CACHE_DIR, MEDIA_DIR } from "./paths"

export type BuiltView = { content: ViewContent; frames: Frame[]; manifest?: string }

export async function pool<T, R>(items: T[], size: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i]!, i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker))
  return out
}

export const POOL = Math.max(1, Math.min(4, os.availableParallelism()))

export async function loadViews(production: boolean): Promise<ViewContent[]> {
  const registry = await loadContentRegistry()
  const views = await Promise.all((await listViewKeys()).map(loadContent))
  return production ? views.filter((v) => !isTestView(v, registry)) : views
}

// Derives every source view's tiers into public/media/<key>/frames/, from the cache where unchanged, and drops
// files a previous build left there. Views with V_From get their source's frames.
export async function deriveViews(views: ViewContent[]): Promise<Map<string, Frame[]>> {
  const frames = new Map<string, Frame[]>()
  for (const content of views.filter((v) => !v.view.V_From)) {
    const key = content.view.V_Key
    const prefix = `${key}/frames`
    const derived = await pool(masterPaths(content), POOL, (master, i) =>
      deriveFrame({ view: content.view, master, round: i + 1, mediaDir: MEDIA_DIR, prefix, cacheDir: CACHE_DIR }),
    )
    await prune(path.join(MEDIA_DIR, prefix), new Set(derived.flatMap((f) => Object.values(f.F_Src).map((s) => path.basename(s)))))
    frames.set(
      key,
      derived.map((f, i) => ({ ...f, F_Round: f.F_Round as Frame["F_Round"], F_Prompt: content.frames[i]?.F_Prompt ?? "" })),
    )
  }
  for (const content of views.filter((v) => v.view.V_From)) {
    const borrowed = frames.get(sourceKey(content))
    if (!borrowed) throw new Error(`${content.view.V_Key} borrows frames from ${sourceKey(content)}, which this build does not include`)
    frames.set(content.view.V_Key, borrowed)
  }
  return frames
}

// One manifest per view and the registry over them. A video view without its clips yet is left out with a
// warning: encode-clips writes them and then rewrites the manifests.
export async function writeManifests(views: ViewContent[], frames: Map<string, Frame[]>, production: boolean): Promise<RegistryView[]> {
  const entries: RegistryView[] = []
  for (const content of views) {
    const key = content.view.V_Key
    const clips = await loadClips(key)
    const dir = path.join(MEDIA_DIR, key)
    if (content.view.V_Mode === "video" && !clips) {
      console.warn(`! ${key}: video view with no content/${key}/clips.json yet, left out of the registry`)
      continue
    }
    const manifest = buildManifest(content, frames.get(key)!, clips)
    const json = JSON.stringify(manifest)
    const name = `manifest.${hash8(new TextEncoder().encode(json))}.json`
    await mkdir(dir, { recursive: true })
    await writeFile(path.join(dir, name), json)
    for (const f of await readdir(dir)) if (/^manifest\.[0-9a-f]{8}\.json$/.test(f) && f !== name) await rm(path.join(dir, f))
    entries.push({ V_Key: content.view.V_Key, V_Label: content.view.V_Label, V_Mode: content.view.V_Mode, V_Manifest: `${key}/${name}` })
  }
  const registry = buildRegistry(await loadContentRegistry(), entries, { production })
  await writeFile(path.join(MEDIA_DIR, "registry.json"), `${JSON.stringify(registry, null, 2)}\n`)
  return registry.views
}

export async function prune(dir: string, keep: Set<string>): Promise<void> {
  if (!(await exists(dir))) return
  for (const f of await readdir(dir)) if (!keep.has(f)) await rm(path.join(dir, f), { recursive: true })
}

export async function readManifestJson(entry: RegistryView): Promise<unknown> {
  return JSON.parse(await readFile(path.join(MEDIA_DIR, entry.V_Manifest), "utf8"))
}

export function arg(name: string, argv = process.argv.slice(2)): string | undefined {
  const i = argv.indexOf(`--${name}`)
  if (i >= 0) return argv[i + 1]
  const eq = argv.find((a) => a.startsWith(`--${name}=`))
  return eq?.slice(name.length + 3)
}

export function flag(name: string, argv = process.argv.slice(2)): boolean {
  return argv.includes(`--${name}`)
}

export function seconds(since: number): string {
  return `${((performance.now() - since) / 1000).toFixed(1)} s`
}

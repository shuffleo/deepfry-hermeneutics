import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { parseContent, parseContentRegistry, type ContentRegistry, type ViewContent } from "../../src/model/schema"
import { exists } from "./derive"
import { CONTENT_DIR, ROOT, STILLS_DIR } from "./paths"

// Where each source view's JPEG masters live. Views with V_From borrow their source's masters.
const MASTERS: Record<string, string> = { "hk.nano-banana-pro": STILLS_DIR }

// The model revisions analysis/ground/run.py downloads; every tags.json run block must name them.
const MODELS_LOCK = path.join(ROOT, "analysis/ground/models.lock.json")

const readJson = async (file: string): Promise<unknown> => JSON.parse(await readFile(file, "utf8"))

export async function loadContentRegistry(): Promise<ContentRegistry> {
  return parseContentRegistry(await readJson(path.join(CONTENT_DIR, "registry.json")))
}

export async function listViewKeys(): Promise<string[]> {
  const dirs = await readdir(CONTENT_DIR, { withFileTypes: true })
  const keys: string[] = []
  for (const d of dirs) if (d.isDirectory() && (await exists(path.join(CONTENT_DIR, d.name, "view.json")))) keys.push(d.name)
  return keys.sort()
}

// A view's own view.json, with the rest of its content from V_From's folder when it borrows, and the metric specs
// every view shares.
export async function loadContent(key: string): Promise<ViewContent> {
  const view = (await readJson(path.join(CONTENT_DIR, key, "view.json"))) as { V_From?: string }
  const from = view.V_From ?? key
  if (from !== key && (await readJson(path.join(CONTENT_DIR, from, "view.json")) as { V_From?: string }).V_From) {
    throw new Error(`${key} borrows from ${from}, which borrows in turn; V_From must name a view with its own content`)
  }
  const dir = path.join(CONTENT_DIR, from)
  return parseContent(
    {
      view,
      frames: await readJson(path.join(dir, "frames.json")),
      notes: await readJson(path.join(dir, "notes.json")),
      stats: await readJson(path.join(dir, "stats.json")),
      tags: await readJson(path.join(dir, "tags.json")),
      measures: await readJson(path.join(dir, "measures.json")),
      metrics: await readJson(path.join(CONTENT_DIR, "metrics.json")),
    },
    { lock: await readJson(MODELS_LOCK) },
  )
}

export function sourceKey(content: ViewContent): string {
  return content.view.V_From ?? content.view.V_Key
}

export function masterPaths(content: ViewContent): string[] {
  const dir = MASTERS[sourceKey(content)]
  if (!dir) throw new Error(`no masters are known for ${sourceKey(content)}; add its folder to MASTERS in scripts/media/content.ts`)
  return Array.from({ length: content.view.V_Rounds }, (_, i) => path.join(dir, `${String(i + 1).padStart(2, "0")}.jpeg`))
}

export function isTestView(content: ViewContent, registry: ContentRegistry): boolean {
  const place = registry.places.find((p) => p.P_Id === content.view.V_Place)
  const model = registry.models.find((m) => m.M_Id === content.view.V_Model)
  return !!place?.P_Test || !!model?.M_Test
}

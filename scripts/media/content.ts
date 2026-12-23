import { createHash } from "node:crypto"
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { parseContent, parseContentRegistry, type ContentRegistry, type ViewContent } from "../../src/model/schema"
import { exists } from "./derive"
import { CONTENT_DIR, ROOT, STILLS_DIR } from "./paths"

const ORIGINAL_VIEW = "hk.nano-banana-pro"
const ORIGINAL_REVIEWED_TAGS = "9fd2dd41a2f540cc74166d8db8517a403142ec7a669613a6231d934da492eeac"
const KEYWORD_TAXONOMY = path.join(CONTENT_DIR, "keyword-taxonomy.json")
const digest = (data: string) => createHash("sha256").update(data).digest("hex")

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
  const [tagText, taxonomyText] = await Promise.all([
    readFile(path.join(dir, "tags.json"), "utf8"),
    readFile(KEYWORD_TAXONOMY, "utf8"),
  ])
  const content = parseContent(
    {
      view,
      frames: await readJson(path.join(dir, "frames.json")),
      notes: await readJson(path.join(dir, "notes.json")),
      stats: await readJson(path.join(dir, "stats.json")),
      tags: JSON.parse(tagText),
      measures: await readJson(path.join(dir, "measures.json")),
      metrics: await readJson(path.join(CONTENT_DIR, "metrics.json")),
    },
    { lock: await readJson(MODELS_LOCK) },
  )
  // Only this exact published result may keep its older vocabulary. parseContent and media verification also check still hashes.
  if (from === ORIGINAL_VIEW && digest(tagText) === ORIGINAL_REVIEWED_TAGS) return content
  if (!(content.view.V_AnalysisPending && content.view.V_ReviewedRounds === 0 && !content.run)) requireCurrentTaxonomy(content, taxonomyText)
  return content
}

export function requireCurrentTaxonomy(content: ViewContent, taxonomyText: string): void {
  const key = content.view.V_From ?? content.view.V_Key
  const stale = () => new Error(`${key}: run the current keyword taxonomy on every still and apply the reviewed proposals before building`)
  if (content.run?.D_Taxonomy !== digest(taxonomyText)) throw stale()
  const taxonomy = JSON.parse(taxonomyText) as { tags: { id: string; category: string; en: string; zh: string; prompt: string }[] }
  const expected = new Map(taxonomy.tags.map(tag => [tag.id, tag]))
  const labels = content.statLabels.filter(label => label.L_Kind === "count")
  if (labels.length !== expected.size) throw stale()
  for (const label of content.statLabels) {
    const target = expected.get(label.L_Kind === "tag" ? label.L_Id.replace(/^tag:/, "") : label.L_Id)
    if (!target || label.L_Prompt !== target.prompt || label.L_Category !== target.category || label.L_Name !== target.en ||
      (label.L_Kind === "count" && label.L_NameHant !== target.zh)) throw stale()
  }
}

export function sourceKey(content: ViewContent): string {
  return content.view.V_From ?? content.view.V_Key
}

export function masterPaths(content: ViewContent): string[] {
  const key = sourceKey(content)
  const dir = key === ORIGINAL_VIEW ? STILLS_DIR : path.join(STILLS_DIR, key)
  return Array.from({ length: content.view.V_Rounds }, (_, i) => path.join(dir, `${String(i + 1).padStart(2, "0")}.${content.view.V_MasterExt ?? "jpeg"}`))
}

export function isTestView(content: ViewContent, registry: ContentRegistry): boolean {
  const place = registry.places.find((p) => p.P_Id === content.view.V_Place)
  const model = registry.models.find((m) => m.M_Id === content.view.V_Model)
  return !!place?.P_Test || !!model?.M_Test
}

import { readFile } from "node:fs/promises"
import path from "node:path"
import type { ViewContent } from "../../src/model/schema"
import type { Frame } from "../../src/model/types"
import { CONTENT_DIR, pad } from "./paths"
import { TIER_NAMES } from "./tiers"

export type CatalogFrame = Pick<Frame, "F_Round" | "F_NatW" | "F_NatH" | "F_Hash" | "F_Src">

export async function publishedFrames(content: ViewContent): Promise<Frame[]> {
  const { V_Key: key, V_Rounds: rounds } = content.view
  const folder = path.join(CONTENT_DIR, key)
  const [catalog, imported] = await Promise.all([
    readFile(path.join(folder, "media-frames.json"), "utf8").then(text => JSON.parse(text) as CatalogFrame[]),
    readFile(path.join(folder, "import.json"), "utf8").then(text => JSON.parse(text) as {
      frames: { round: number; sha256: string; dimensions: [number, number] }[]
    }),
  ])
  return validateCatalog(key, rounds, catalog, imported.frames)
}

export function validateCatalog(
  key: string, rounds: number, catalog: CatalogFrame[],
  imported: { round: number; sha256: string; dimensions: [number, number] }[],
): Frame[] {
  if (!Array.isArray(catalog) || catalog.length !== rounds) throw new Error(`${key}: expected ${rounds} published media frames`)
  const masters = new Map(imported.map(row => [row.round, row]))
  return catalog.map((f, index) => {
    const r = index + 1
    const master = masters.get(r)
    if (!master && (key !== "hk.nano-banana-pro" || r > 50)) {
      throw new Error(`${key} R${pad(r)}: original master is missing from the import register`)
    }
    if (f.F_Round !== r || !/^[a-f0-9]{64}$/.test(f.F_Hash) ||
      ![f.F_NatW, f.F_NatH].every(n => Number.isSafeInteger(n) && n > 0) ||
      (master && (master.sha256 !== f.F_Hash || master.dimensions[0] !== f.F_NatW || master.dimensions[1] !== f.F_NatH))) {
      throw new Error(`${key} R${pad(r)}: media catalog does not match the original master`)
    }
    if (Object.keys(f.F_Src).length > TIER_NAMES.length) {
      throw new Error(`${key} R${pad(r)}: unexpected tier in the media catalog`)
    }
    for (const tier of TIER_NAMES) {
      const prefix = `${key}/frames/${pad(r)}.${tier}.`
      const src = f.F_Src[tier]
      if (!src?.startsWith(prefix) || !/^[a-f0-9]{8}\.webp$/.test(src.slice(prefix.length))) {
        throw new Error(`${key} R${pad(r)}: invalid published ${tier} path`)
      }
    }
    return { ...f, F_Prompt: "" }
  })
}

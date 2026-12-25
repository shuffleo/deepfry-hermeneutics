import names from "../../content/label-names.json" with { type: "json" }
import taxonomy from "../../content/keyword-taxonomy.json" with { type: "json" }
import type { StatLabel } from "./types.ts"

const HAN = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]+/gu

export type LabelName = { hant?: string; name: string }
type DisplayLabel = Pick<StatLabel, "L_Id" | "L_Name" | "L_NameHant">

const displayNames = new Map<string, { hant: string; name?: string }>(Object.entries(names))
const canonicalChinese = new Map(taxonomy.tags.map(tag => [tag.id, tag.zh]))

export function isPublicLabel({ L_Id }: Pick<StatLabel, "L_Id">): boolean {
  return L_Id !== "chinese-chars"
}

// The public research surfaces share reviewed count labels. RAM++ frame
// vocabulary (and historic supplementary boxes) never enters research totals.
export function isReviewedTag(label: StatLabel): boolean {
  return label.L_Kind === "count" && label.L_Src !== "ram" && isPublicLabel(label)
}

// Public names are independent of detector prompts and RAM++'s raw L_NameZh.
export function labelName(l: DisplayLabel): LabelName {
  const canonicalId = l.L_Id.replace(/^tag:/, "")
  const display = displayNames.get(l.L_Id) ?? displayNames.get(canonicalId)
  const legacy = l.L_Name.match(HAN)
  const hant = display?.hant ?? l.L_NameHant ?? legacy?.join(" ") ?? canonicalChinese.get(canonicalId)
  const name = display?.name ?? (legacy ? l.L_Name.replace(HAN, " ").replace(/\s+/g, " ").trim() : l.L_Name)
  return hant ? { hant, name } : { name }
}

export function labelText(l: DisplayLabel): string {
  const { hant, name } = labelName(l)
  return hant && name ? `${hant} ${name}` : (hant ?? name)
}

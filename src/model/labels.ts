import names from "../../content/label-names.json" with { type: "json" }
import type { StatLabel } from "./types.ts"

const HAN = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]+/gu

export type LabelName = { hant?: string; name: string }
type DisplayLabel = Pick<StatLabel, "L_Id" | "L_Name" | "L_NameHant">

const displayNames = new Map<string, { hant: string; name?: string }>(Object.entries(names))

export function isPublicLabel({ L_Id }: Pick<StatLabel, "L_Id">): boolean {
  return L_Id !== "chinese-chars"
}

// Public names are independent of detector prompts and RAM++'s raw L_NameZh.
export function labelName(l: DisplayLabel): LabelName {
  const display = displayNames.get(l.L_Id)
  const legacy = l.L_Name.match(HAN)
  const hant = l.L_NameHant ?? display?.hant ?? legacy?.join(" ")
  const name = display?.name ?? (legacy ? l.L_Name.replace(HAN, " ").replace(/\s+/g, " ").trim() : l.L_Name)
  return hant ? { hant, name } : { name }
}

export function labelText(l: DisplayLabel): string {
  const { hant, name } = labelName(l)
  return hant && name ? `${hant} ${name}` : (hant ?? name)
}

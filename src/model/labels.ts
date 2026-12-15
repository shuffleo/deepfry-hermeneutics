import type { StatLabel } from "./types.ts"

// Han with the CJK punctuation and full-width forms written beside it. Only a legacy L_Name that writes its own
// Chinese is read for script, so that its Chinese doesn't show again beside L_NameHant.
const HAN = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]+/gu

export type LabelName = { hant?: string; name: string }

// ST4, PN3: Leo's labels name themselves in Hong Kong Traditional Chinese, then in short English. Both are shown as
// the analysis supplies them; RAM++'s raw L_NameZh is the developer's analysis page's alone.
export function labelName(l: Pick<StatLabel, "L_Name" | "L_NameHant">): LabelName {
  if (!l.L_NameHant) return { name: l.L_Name }
  if (!l.L_Name.match(HAN)) return { hant: l.L_NameHant, name: l.L_Name }
  return { hant: l.L_NameHant, name: l.L_Name.replace(HAN, " ").replace(/\s+/g, " ").trim() }
}

export function labelText(l: Pick<StatLabel, "L_Name" | "L_NameHant">): string {
  const { hant, name } = labelName(l)
  return hant && name ? `${hant} ${name}` : (hant ?? name)
}

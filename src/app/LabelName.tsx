import { labelName } from "@/model/labels"
import type { StatLabel } from "@/model/types"

// A label's curated Hong Kong Traditional name, marked as such for its glyphs and its voice, then its English.
export function LabelName({ label }: { label: StatLabel }) {
  const { hant, name } = labelName(label)
  return (
    <>
      {hant && (
        <span lang="zh-Hant-HK" data-part="label-hant">
          {hant}
        </span>
      )}
      {hant && name && " "}
      {name && <span lang="en" data-part="label-name">{name}</span>}
    </>
  )
}

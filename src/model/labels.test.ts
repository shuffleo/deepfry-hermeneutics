import { describe, expect, it } from "vitest"
import statsJson from "../../content/hk.nano-banana-pro/stats.json"
import tagsJson from "../../content/hk.nano-banana-pro/tags.json"
import { labelName, labelText } from "./labels.ts"
import type { StatLabel } from "./types.ts"

const labels = [...statsJson.statLabels, ...tagsJson.statLabels] as StatLabel[]

describe("labelName: the curated Hong Kong Traditional name, then the short English", () => {
  it("names a label without L_NameHant by its L_Name as supplied, mixed or not", () => {
    expect(labelName({ L_Name: "Food delivery worker" })).toEqual({ name: "Food delivery worker" })
    expect(labelName({ L_Name: "舞獅 Lion dance" })).toEqual({ name: "舞獅 Lion dance" })
    expect(labelName({ L_Name: "Neon 招牌" })).toEqual({ name: "Neon 招牌" })
  })

  it("puts L_NameHant first and L_Name after it, both as supplied", () => {
    expect(labelName({ L_Name: "Delivery rider", L_NameHant: "外賣速遞" })).toEqual({ hant: "外賣速遞", name: "Delivery rider" })
    expect(labelText({ L_Name: "Delivery rider", L_NameHant: "外賣速遞" })).toBe("外賣速遞 Delivery rider")
  })

  it("drops a legacy mixed L_Name's own Chinese once L_NameHant supplies it, so no Chinese shows twice", () => {
    expect(labelName({ L_Name: "Neon 招牌", L_NameHant: "霓虹招牌" })).toEqual({ hant: "霓虹招牌", name: "Neon" })
    expect(labelName({ L_Name: "舞獅 Lion dance", L_NameHant: "舞獅" })).toEqual({ hant: "舞獅", name: "Lion dance" })
    expect(labelText({ L_Name: "舞獅", L_NameHant: "舞獅" })).toBe("舞獅")
  })

  it("never shows RAM++'s raw L_NameZh, which stays on the developer's analysis page", () => {
    const tag = { L_Name: "building", L_NameZh: "建筑" }
    expect(labelText(tag)).toBe("building")
  })

  it("names every label the content holds today by its L_Name", () => {
    for (const l of labels) expect(labelText(l), l.L_Id).toBe(l.L_NameHant ? `${l.L_NameHant} ${labelName(l).name}`.trim() : l.L_Name)
  })
})

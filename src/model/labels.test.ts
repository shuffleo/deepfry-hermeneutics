import { describe, expect, it } from "vitest"
import taxonomy from "../../content/keyword-taxonomy.json"
import statsJson from "../../content/hk.nano-banana-pro/stats.json"
import tagsJson from "../../content/hk.nano-banana-pro/tags.json"
import { isPublicLabel, labelName, labelText } from "./labels.ts"
import type { StatLabel } from "./types.ts"

const labels = [...statsJson.statLabels, ...tagsJson.statLabels] as StatLabel[]

describe("labelName: the curated Hong Kong Traditional name, then the short English", () => {
  it("keeps English-only drafts usable and separates older mixed-script names", () => {
    expect(labelName({ L_Id: "new", L_Name: "Food delivery worker" })).toEqual({ name: "Food delivery worker" })
    expect(labelName({ L_Id: "new", L_Name: "舞獅 Lion dance" })).toEqual({ hant: "舞獅", name: "Lion dance" })
    expect(labelName({ L_Id: "new", L_Name: "Neon 招牌" })).toEqual({ hant: "招牌", name: "Neon" })
  })

  it("puts L_NameHant first and L_Name after it, both as supplied", () => {
    const label = { L_Id: "delivery-worker", L_Name: "Delivery rider", L_NameHant: "外賣速遞" }
    expect(labelName(label)).toEqual({ hant: "外賣速遞", name: "Delivery rider" })
    expect(labelText(label)).toBe("外賣速遞 Delivery rider")
  })

  it("drops a legacy mixed L_Name's own Chinese once L_NameHant supplies it, so no Chinese shows twice", () => {
    expect(labelName({ L_Id: "new", L_Name: "Neon 招牌", L_NameHant: "霓虹招牌" })).toEqual({ hant: "霓虹招牌", name: "Neon" })
    expect(labelText({ L_Id: "new", L_Name: "舞獅", L_NameHant: "舞獅" })).toBe("舞獅")
  })

  it.each([
    ["neon-sign", "霓虹燈招牌 neon sign"],
    ["lion-dance", "舞獅 Lion dance"],
    ["delivery-worker", "外賣員 Delivery rider"],
    ["tag:sign", "招牌 sign"],
    ["tag:person", "路人 person"],
    ["tag:building", "大廈 building"],
    ["tag:motorcycle", "電單車 motorcycle"],
  ])("presents %s as %s", (id, text) => {
    expect(labelText(labels.find((l) => l.L_Id === id)!)).toBe(text)
  })

  it("has two separate languages for every public label in the shipped content", () => {
    for (const l of labels.filter(isPublicLabel)) {
      const { hant, name } = labelName(l)
      expect(hant, l.L_Id).toMatch(/\p{Script=Han}/u)
      expect(Array.from(hant ?? "").length, l.L_Id).toBeLessThanOrEqual(5)
      expect(name, l.L_Id).toMatch(/^[a-z][a-z -]*$/i)
    }
  })

  it("uses concise English and at most five Traditional Chinese characters for every canonical tag", () => {
    for (const { id, en, zh } of taxonomy.tags) {
      const count = labelName({ L_Id: id, L_Name: en, L_NameHant: zh })
      const ram = labelName({ L_Id: `tag:${id}`, L_Name: en })
      expect(Array.from(count.hant ?? "").length, id).toBeGreaterThan(0)
      expect(Array.from(count.hant ?? "").length, id).toBeLessThanOrEqual(5)
      expect(Array.from(ram.hant ?? "").length, id).toBeLessThanOrEqual(5)
      expect(count.name.length, id).toBeLessThanOrEqual(24)
      expect(ram.name, id).toBe(count.name)
    }
    expect(labelText({ L_Id: "music-release-cover", L_Name: "record sleeve or cassette cover" }))
      .toBe("專輯封面 Album cover")
  })

  it("hides the Chinese characters category without removing its analysis label or detections", () => {
    expect(labels.filter((l) => !isPublicLabel(l)).map((l) => l.L_Id)).toEqual(["chinese-chars"])
    expect(statsJson.statLabels.find((l) => l.L_Id === "chinese-chars")).toMatchObject({ L_Name: "Chinese characters", L_Prompt: "chinese characters" })
    expect(statsJson.stats.some((s) => s.S_Label === "chinese-chars")).toBe(true)
    expect(tagsJson.statLabels.find((l) => l.L_Id === "tag:building")?.L_NameZh).toBe("建筑")
  })
})

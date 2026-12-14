// @vitest-environment node
import { describe, expect, it } from "vitest"
import { isProductionBuild } from "./paths"

describe("isProductionBuild", () => {
  it("is true for Workers Builds of main, the Pages production branch and HK_BUILD=production", () => {
    expect(isProductionBuild({ WORKERS_CI_BRANCH: "main" })).toBe(true)
    expect(isProductionBuild({ CF_PAGES_BRANCH: "production" })).toBe(true)
    expect(isProductionBuild({ HK_BUILD: "production" })).toBe(true)
  })

  it("is false for preview branches and local builds", () => {
    expect(isProductionBuild({ WORKERS_CI_BRANCH: "cursor/pr-02-media" })).toBe(false)
    expect(isProductionBuild({ CF_PAGES_BRANCH: "main" })).toBe(false)
    expect(isProductionBuild({})).toBe(false)
  })
})

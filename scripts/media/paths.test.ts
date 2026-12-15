// @vitest-environment node
import { describe, expect, it } from "vitest"
import { isProductionBuild } from "./paths"

describe("isProductionBuild", () => {
  it("is true for Workers Builds of main and for HKM_PRODUCTION=1", () => {
    expect(isProductionBuild({ WORKERS_CI_BRANCH: "main" })).toBe(true)
    expect(isProductionBuild({ HKM_PRODUCTION: "1" })).toBe(true)
    expect(isProductionBuild({ WORKERS_CI_BRANCH: "cursor/pr-22-launch-prep", HKM_PRODUCTION: "1" })).toBe(true)
  })

  it("is false for preview branches and local builds", () => {
    expect(isProductionBuild({ WORKERS_CI_BRANCH: "cursor/pr-02-media" })).toBe(false)
    expect(isProductionBuild({ WORKERS_CI_BRANCH: "main-ish" })).toBe(false)
    expect(isProductionBuild({ HKM_PRODUCTION: "0" })).toBe(false)
    expect(isProductionBuild({})).toBe(false)
  })
})

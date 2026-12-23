// @vitest-environment node
import { describe, expect, it } from "vitest"
import { parseArgs } from "./args"

describe("parseArgs", () => {
  it("defaults to --next for one loop or all three", () => {
    expect(parseArgs(["--", "--loop", "krea-3"])).toMatchObject({ command: "next", loops: ["krea-3"] })
    expect(parseArgs(["--all"]).loops).toEqual(["nano-banana-2-lite", "gpt-image-2", "krea-3"])
    expect(() => parseArgs(["--all", "--loop", "krea-3"])).toThrow(/not both/)
    expect(() => parseArgs([])).toThrow(/--loop/)
  })

  it("keeps MCP result flags off the REST client", () => {
    expect(parseArgs(["--complete", "--loop", "gpt-image-2", "--url", "https://gen.example/1.png"])).toMatchObject({
      command: "complete",
      url: "https://gen.example/1.png",
    })
    expect(parseArgs(["--submitted", "--loop", "krea-3", "--job-id", "abc"])).toMatchObject({
      command: "submitted",
      jobId: "abc",
    })
  })

  it("plan without --loop lists all three loops", () => {
    expect(parseArgs(["--plan"]).command).toBe("plan")
    expect(parseArgs(["--dry-run"]).loops).toEqual(["nano-banana-2-lite", "gpt-image-2", "krea-3"])
    expect(parseArgs(["--loop", "gpt-image-2", "--count", "2"]).count).toBe(2)
  })

  it("status without --loop lists all three loops", () => {
    expect(parseArgs(["--status"]).command).toBe("status")
    expect(parseArgs(["--status"]).loops).toEqual(["nano-banana-2-lite", "gpt-image-2", "krea-3"])
    expect(parseArgs(["--status", "--loop", "krea-3"]).loops).toEqual(["krea-3"])
  })
})

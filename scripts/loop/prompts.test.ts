// @vitest-environment node
import { describe, expect, it } from "vitest"
import { HARDER_PROMPT, SEED_PROMPT, promptFor } from "./prompts"

describe("promptFor", () => {
  it("uses the seed prompt only on round 1", () => {
    expect(promptFor(1)).toBe(SEED_PROMPT)
    expect(promptFor(2)).toBe(HARDER_PROMPT)
    expect(promptFor(51)).toBe(HARDER_PROMPT)
    expect(promptFor(365)).toBe(HARDER_PROMPT)
  })
})

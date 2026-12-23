// @vitest-environment node
import { describe, expect, it } from "vitest"
import { HARDER_PROMPT, SEED_PROMPT } from "./prompts"
import { LOOPS, plannedRounds } from "./models"

describe("plannedRounds", () => {
  it("starts GPT and Krea 3 at round 1, Lite at 51", () => {
    expect(plannedRounds(LOOPS["gpt-image-2"], 365)[0]).toBe(1)
    expect(plannedRounds(LOOPS["krea-3"], 365).at(-1)).toBe(365)
    expect(plannedRounds(LOOPS["gpt-image-2"], 365)).toHaveLength(365)
    expect(plannedRounds(LOOPS["nano-banana-2-lite"], 365)[0]).toBe(51)
    expect(plannedRounds(LOOPS["nano-banana-2-lite"], 365)).toHaveLength(315)
  })

  it("caps with --count", () => {
    expect(plannedRounds(LOOPS["gpt-image-2"], 365, 2)).toEqual([1, 2])
    expect(plannedRounds(LOOPS["nano-banana-2-lite"], 365, 1)).toEqual([51])
  })
})

describe("loop inputs", () => {
  it("sends the seed prompt without image_urls on GPT round 1", () => {
    expect(LOOPS["gpt-image-2"].input({ round: 1 })).toEqual({
      prompt: SEED_PROMPT,
      quality: "high",
      aspect_ratio: "3:4",
      resolution: "2K",
    })
  })

  it("edits the last frame with the intensification prompt", () => {
    expect(LOOPS["krea-3"].input({ round: 2, imageUrl: "https://example/1.png" })).toEqual({
      prompt: HARDER_PROMPT,
      aspect_ratio: "3:4",
      resolution: "2K",
      image_urls: ["https://example/1.png"],
    })
    expect(LOOPS["nano-banana-2-lite"].input({ round: 51, imageUrl: "https://example/50.jpeg" })).toMatchObject({
      prompt: HARDER_PROMPT,
      width: 1792,
      height: 2400,
      image_urls: ["https://example/50.jpeg"],
    })
  })
})

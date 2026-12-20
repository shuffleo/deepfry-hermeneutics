// @vitest-environment node
import { describe, expect, it } from "vitest"
import { backoffMs, retryAfterSeconds } from "./backoff"

describe("backoffMs", () => {
  it("doubles from 1s and caps at 32s", () => {
    expect(backoffMs(0)).toBe(1000)
    expect(backoffMs(1)).toBe(2000)
    expect(backoffMs(5)).toBe(32000)
    expect(backoffMs(12)).toBe(32000)
  })

  it("prefers Retry-After seconds", () => {
    expect(backoffMs(0, 7)).toBe(7000)
  })
})

describe("retryAfterSeconds", () => {
  it("reads a delay in seconds", () => {
    expect(retryAfterSeconds("3")).toBe(3)
    expect(retryAfterSeconds(null)).toBeUndefined()
    expect(retryAfterSeconds("nope")).toBeUndefined()
  })
})

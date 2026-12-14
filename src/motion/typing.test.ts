import { DEFAULTS } from "../settings/file.ts"
import { isPunctuation, typingSchedule, type TypingConfig } from "./typing.ts"

// IN2's committed defaults: 28 characters a second, jitter 0.35, 180 ms after punctuation, seed 7.
const IN2: TypingConfig = {
  cps: DEFAULTS["intro.typeCps"],
  jitter: DEFAULTS["intro.typeJitter"],
  punctMs: DEFAULTS["intro.typePunctMs"],
  seed: DEFAULTS["intro.typeSeed"],
}

const TEXT = "Try harder. Add more 港風."

// The gaps before each keystroke of TEXT from IN2's defaults, stored when IN2 was settled. A change here changes
// the rhythm Leo tuned, so it needs his eye first.
const STORED = [
  25.885, 27.046, 48.19, 41.769, 37.665, 34.986, 36.389, 31.159, 38.401, 42.48, 31.572, 209.218, 43.272, 37.594, 30.17,
  34.118, 32.391, 37.972, 32.462, 48.214, 31.335, 45.899, 30.023, 28.934,
]

describe("typingSchedule", () => {
  it("matches the stored gaps for seed 7", () => {
    const gaps = typingSchedule(TEXT, IN2).map((g) => Math.round(g * 1000) / 1000)
    expect(gaps).toEqual(STORED)
  })

  it("totals one keystroke per character at the set speed, plus a pause after each punctuation mark but the last", () => {
    expect(IN2).toEqual({ cps: 28, jitter: 0.35, punctMs: 180, seed: 7 })
    const chars = Array.from(TEXT)
    const pauses = chars.slice(0, -1).filter(isPunctuation).length
    expect(pauses).toBe(1)
    const total = typingSchedule(TEXT, IN2).reduce((a, b) => a + b, 0)
    expect(total).toBeCloseTo((chars.length * 1000) / IN2.cps + pauses * IN2.punctMs, 6)
  })

  it("keeps every gap within the jitter of the base, with the pause on the keystroke after punctuation", () => {
    const base = 1000 / IN2.cps
    const chars = Array.from(TEXT)
    typingSchedule(TEXT, IN2).forEach((gap, i) => {
      const pause = i > 0 && isPunctuation(chars[i - 1]!) ? IN2.punctMs : 0
      expect(gap - pause).toBeGreaterThanOrEqual(base * (1 - IN2.jitter) - 1e-9)
      expect(gap - pause).toBeLessThanOrEqual(base * (1 + IN2.jitter) + 1e-9)
    })
  })

  it("counts Chinese punctuation and Han characters one keystroke each", () => {
    const text = "極致港風。HK"
    const gaps = typingSchedule(text, { ...IN2, jitter: 0 })
    expect(gaps).toHaveLength(7)
    expect(gaps[5]).toBeCloseTo(1000 / IN2.cps + IN2.punctMs, 9)
  })

  it("is even with no jitter, repeats for a seed and changes with it", () => {
    expect(new Set(typingSchedule("abcdef", { ...IN2, jitter: 0 }))).toEqual(new Set([1000 / IN2.cps]))
    expect(typingSchedule(TEXT, IN2)).toEqual(typingSchedule(TEXT, IN2))
    expect(typingSchedule(TEXT, { ...IN2, seed: 8 })).not.toEqual(typingSchedule(TEXT, IN2))
  })

  it("has no keystrokes for no text", () => {
    expect(typingSchedule("", IN2)).toEqual([])
  })
})

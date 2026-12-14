import { describe, expect, it } from "vitest"
import { scrambleFrame } from "./ScrambleIn"

const TEXT = "About HK-Maxxing: 50 rounds of 極致港風, 五十年不變."
const CHARS = [...TEXT]

// A seeded generator, so a failure replays.
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32
    return s / 2 ** 32
  }
}

function scriptOf(ch: string) {
  if (/\p{Lu}/u.test(ch)) return "upper"
  if (/\p{Ll}/u.test(ch)) return "lower"
  if (/\p{Nd}/u.test(ch)) return "digit"
  if (/\p{Script=Han}/u.test(ch)) return "han"
  return ch
}

describe("scrambleFrame", () => {
  it("reveals the share of letters the progress has reached and scrambles a run of them ahead", () => {
    const f = scrambleFrame(TEXT, 0.5, 4, seeded(1))
    const n = Math.floor(CHARS.length * 0.5)
    expect(f.shown).toBe(CHARS.slice(0, n).join(""))
    expect([...f.scrambled]).toHaveLength(4)
    expect(f.rest).toBe(CHARS.slice(n + 4).join(""))
  })

  it("keeps every letter's place, so the copy wraps like the text under it", () => {
    for (let p = 0; p <= 1; p += 0.02) {
      const f = scrambleFrame(TEXT, p, 4, seeded(Math.round(p * 100)))
      expect([...f.shown, ...f.scrambled, ...f.rest]).toHaveLength(CHARS.length)
    }
  })

  it("draws each scrambled letter from the script of the letter it covers", () => {
    for (let p = 0; p < 1; p += 0.01) {
      const f = scrambleFrame(TEXT, p, 6, seeded(Math.round(p * 1000)))
      const start = [...f.shown].length
      ;[...f.scrambled].forEach((ch, i) => expect(scriptOf(ch), `${ch} covers ${CHARS[start + i]}`).toBe(scriptOf(CHARS[start + i])))
    }
  })

  it("starts with only the scrambled run and ends with the whole text", () => {
    const first = scrambleFrame(TEXT, 0, 4, seeded(2))
    expect(first.shown).toBe("")
    expect([...first.scrambled]).toHaveLength(4)
    expect(scrambleFrame(TEXT, 1, 4, seeded(3))).toEqual({ shown: TEXT, scrambled: "", rest: "" })
  })

  it("never runs the scramble past the end of the text", () => {
    const f = scrambleFrame("Hi", 0, 4, seeded(4))
    expect([...f.scrambled]).toHaveLength(2)
    expect(f.rest).toBe("")
  })
})

export type TypingConfig = { cps: number; jitter: number; punctMs: number; seed: number }

const PUNCTUATION = /[.,!?;:。，、！？；：…]/

export function isPunctuation(char: string): boolean {
  return PUNCTUATION.test(char)
}

// Mulberry32: a seeded stream of numbers in [0, 1).
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// IN2: the wait before each keystroke of `text`, one per code point, spaces included. Each wait is 1000 / cps,
// jittered by up to ±jitter of itself, plus punctMs after a punctuation mark. The jitter is centred, so the waits add
// up to exactly one keystroke per character plus the pauses, whatever the seed.
export function typingSchedule(text: string, c: TypingConfig): number[] {
  const chars = Array.from(text)
  if (!chars.length) return []
  const base = 1000 / c.cps
  const random = seeded(c.seed)
  const raw = chars.map(() => random() * 2 - 1)
  const mean = raw.reduce((a, b) => a + b, 0) / raw.length
  const centred = raw.map((u) => u - mean)
  const widest = Math.max(1, ...centred.map(Math.abs))
  return chars.map((_, i) => {
    const pause = i > 0 && isPunctuation(chars[i - 1]!) ? c.punctMs : 0
    return base * (1 + (c.jitter * centred[i]!) / widest) + pause
  })
}

import gsap from "gsap"

// DL8, after Fancy Components' scramble-in, rebuilt on GSAP. The real text stays in place at its final size from the
// first frame, transparent while it scrambles, so the dialog never resizes and a screen reader reads it whole. Only
// an aria-hidden copy over it scrambles.

export type ScrambleFrame = { shown: string; scrambled: string; rest: string }
export type ScrambleOptions = { ms: number; letters: number; offsetMs: number }
export type Scramble = { timeline: gsap.core.Timeline; clear(): void }

const UPPER = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"]
const LOWER = [..."abcdefghijklmnopqrstuvwxyz"]
const DIGITS = [..."0123456789"]
const LATIN = /\p{Script=Latin}/u
const CAPITAL = /\p{Lu}/u
const DIGIT = /\p{Nd}/u
const HAN = /\p{Script=Han}/u

type Prepared = { chars: string[]; han: string[] }

function prepare(text: string): Prepared {
  const chars = [...text]
  return { chars, han: [...new Set(chars.filter((ch) => HAN.test(ch)))] }
}

// A scrambled letter comes from the script of the letter it covers, so it keeps that letter's width. Han letters
// draw from the block's own, which its font is sure to hold. Spaces and punctuation stay as they are.
function poolOf(ch: string, han: string[]): string[] | null {
  if (LATIN.test(ch)) return CAPITAL.test(ch) ? UPPER : LOWER
  if (DIGIT.test(ch)) return DIGITS
  if (HAN.test(ch)) return han
  return null
}

function revealedAt({ chars }: Prepared, progress: number) {
  return Math.floor(chars.length * Math.min(1, Math.max(0, progress)))
}

function frameOf({ chars, han }: Prepared, revealed: number, letters: number, random: () => number): ScrambleFrame {
  const end = Math.min(chars.length, revealed + letters)
  const scrambled = chars.slice(revealed, end).map((ch) => {
    const pool = poolOf(ch, han)
    return pool ? pool[Math.floor(random() * pool.length)] : ch
  })
  return { shown: chars.slice(0, revealed).join(""), scrambled: scrambled.join(""), rest: chars.slice(end).join("") }
}

export function scrambleFrame(text: string, progress: number, letters: number, random: () => number = Math.random): ScrambleFrame {
  const prepared = prepare(text)
  return frameOf(prepared, revealedAt(prepared, progress), letters, random)
}

// The text and its copy, inside a block such as a heading or a paragraph. The copy keeps the letters still to come,
// hidden, so it wraps exactly as the text under it.
export function ScrambleText({ children }: { children: string }) {
  return (
    <>
      <span data-part="scramble-real">{children}</span>
      <span data-part="scramble-copy" aria-hidden="true">
        <span data-part="scramble-shown" />
        <span data-part="scramble-run" />
        <span data-part="scramble-rest" />
      </span>
    </>
  )
}

type Block = { block: HTMLElement; parts: HTMLElement[]; prepared: Prepared; revealed: number }

function draw(b: Block, frame: ScrambleFrame) {
  const [shown, run, rest] = b.parts
  shown.textContent = frame.shown
  run.textContent = frame.scrambled
  rest.textContent = frame.rest
}

// One tween per block, in document order, so the title leads and each paragraph follows by the offset. A tween's
// progress sets how many letters are revealed, and the run scrambled ahead of them is redrawn as that count moves.
// Every block blanks at once, so none shows before its turn.
export function scrambleIn(root: HTMLElement, { ms, letters, offsetMs }: ScrambleOptions): Scramble {
  const blocks: Block[] = [...root.querySelectorAll<HTMLElement>('[data-part="scramble-copy"]')].map((copy) => {
    const block = copy.parentElement!
    const real = block.querySelector<HTMLElement>('[data-part="scramble-real"]')!
    return { block, parts: [...copy.children] as HTMLElement[], prepared: prepare(real.textContent ?? ""), revealed: -1 }
  })
  const finish = (b: Block) => {
    b.block.removeAttribute("data-scrambling")
    draw(b, { shown: "", scrambled: "", rest: "" })
  }
  const timeline = gsap.timeline({ paused: true })
  blocks.forEach((b, i) => {
    b.block.setAttribute("data-scrambling", "")
    draw(b, { shown: "", scrambled: "", rest: b.prepared.chars.join("") })
    const state = { progress: 0 }
    timeline.to(
      state,
      {
        progress: 1,
        duration: ms / 1000,
        ease: "none",
        onUpdate() {
          const revealed = revealedAt(b.prepared, state.progress)
          if (revealed === b.revealed) return
          b.revealed = revealed
          draw(b, frameOf(b.prepared, revealed, letters, Math.random))
        },
        onComplete: () => finish(b),
      },
      (i * offsetMs) / 1000,
    )
  })
  return {
    timeline,
    clear() {
      timeline.kill()
      blocks.forEach(finish)
    },
  }
}

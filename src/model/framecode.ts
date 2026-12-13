// The synthetic clips stamp their clip and frame number into their bottom rows, so a probe that reads the
// canvas knows exactly which frame is on screen. 16 blocks across the width, most significant bit first:
// 6 bits of clip number (the transition's T_From), then 10 bits of frame number within the clip.
export const CODE_BLOCKS = 16
export const CODE_ROWS = 8
export const CLIP_BITS = 6
const FRAME_BITS = CODE_BLOCKS - CLIP_BITS
export const MAX_CLIP = 2 ** CLIP_BITS - 1
export const MAX_FRAME = 2 ** FRAME_BITS - 1

export function codeValue(clip: number, frame: number): number {
  if (!Number.isInteger(clip) || clip < 0 || clip > MAX_CLIP) throw new RangeError(`clip ${clip} is outside 0..${MAX_CLIP}`)
  if (!Number.isInteger(frame) || frame < 0 || frame > MAX_FRAME) throw new RangeError(`frame ${frame} is outside 0..${MAX_FRAME}`)
  return clip * 2 ** FRAME_BITS + frame
}

export function codeBits(clip: number, frame: number): boolean[] {
  const value = codeValue(clip, frame)
  return Array.from({ length: CODE_BLOCKS }, (_, i) => Math.floor(value / 2 ** (CODE_BLOCKS - 1 - i)) % 2 === 1)
}

// Block i spans x from blockStart(i) up to blockStart(i + 1).
export function blockStart(i: number, width: number): number {
  return Math.round((i * width) / CODE_BLOCKS)
}

export function codeBlock(x: number, width: number): number {
  let i = Math.min(CODE_BLOCKS - 1, Math.floor((x * CODE_BLOCKS) / width))
  while (i > 0 && x < blockStart(i, width)) i--
  while (i < CODE_BLOCKS - 1 && x >= blockStart(i + 1, width)) i++
  return i
}

// Reads the middle of each block, away from its edges and from the codec's blur across them.
export function readFrameCode(data: ArrayLike<number>, width: number, height: number, channels = 4): { clip: number; frame: number } {
  let value = 0
  for (let i = 0; i < CODE_BLOCKS; i++) {
    const x0 = blockStart(i, width)
    const x1 = blockStart(i + 1, width)
    const inset = Math.floor((x1 - x0) / 4)
    let sum = 0
    let n = 0
    for (let y = height - CODE_ROWS + 2; y < height - 2; y++) {
      for (let x = x0 + inset; x < x1 - inset; x++) {
        const p = (y * width + x) * channels
        sum += channels >= 3 ? (data[p]! + data[p + 1]! + data[p + 2]!) / 3 : data[p]!
        n++
      }
    }
    value = value * 2 + (sum / n >= 128 ? 1 : 0)
  }
  return { clip: Math.floor(value / 2 ** FRAME_BITS), frame: value % 2 ** FRAME_BITS }
}

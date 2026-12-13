import { mkdir } from "node:fs/promises"
import path from "node:path"
import { blockStart, CLIP_BITS, CODE_BLOCKS, CODE_ROWS, codeBits, MAX_FRAME } from "../../src/model/framecode"
import { ffmpeg } from "./ffmpeg"

export const SYNTHETIC = { w: 1080, h: 1446, fps: 24, grain: 4, push: 0.04 } as const

type Recipe = {
  // The transition's T_From, stamped into every frame's code.
  clip: number
  size?: { w: number; h: number }
  fps?: number
  ms: number
  // ffmpeg's noise strength. The plan's 10 made a 40 Mbps delivery clip at crf 18.
  grain?: number
}
type Options = Recipe & { from: string; to: string; out: string }

// A stand-in for a Kling morph: a crossfade under a 4% push-in and a slow pan, with temporal grain.
// The push eases out to none at both ends, so the first frame is still `from` and the last is still `to`.
export async function makeSyntheticClip(opts: Options): Promise<void> {
  await mkdir(path.dirname(opts.out), { recursive: true })
  await ffmpeg(syntheticArgs(opts).map((a) => (a === FROM ? opts.from : a === TO ? opts.to : a === OUT ? opts.out : a)))
}

const FROM = "<from>"
const TO = "<to>"
const OUT = "<out>"

// The whole ffmpeg command with placeholders for the files, so a cache key can include every setting.
export function syntheticArgs(opts: Recipe): string[] {
  const { w, h } = opts.size ?? SYNTHETIC
  const fps = opts.fps ?? SYNTHETIC.fps
  const grain = opts.grain ?? SYNTHETIC.grain
  const frames = Math.round((opts.ms * fps) / 1000)
  if (frames < 2) throw new Error(`a ${opts.ms} ms clip at ${fps} fps has fewer than 2 frames`)
  if (frames - 1 > MAX_FRAME) throw new Error(`a ${opts.ms} ms clip at ${fps} fps has more frames than the frame code holds`)
  const seconds = String(frames / fps)
  const last = frames - 1
  // Each still pans its own way, so the motion differs from clip to clip.
  const dx = Math.sin(opts.clip * 1.7)
  const dy = Math.cos(opts.clip * 2.3)
  const move = (sign: 1 | -1) =>
    `scale=${2 * w}:${2 * h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${2 * w}:${2 * h},setsar=1,` +
    `zoompan=z='1+${SYNTHETIC.push}*sin(PI*on/${last})':x='(iw-iw/zoom)*${(0.5 + 0.4 * sign * dx).toFixed(3)}':` +
    `y='(ih-ih/zoom)*${(0.5 + 0.4 * sign * dy).toFixed(3)}':d=1:s=${w}x${h}:fps=${fps},format=yuv420p`
  const graph = [
    `[0:v]${move(1)}[a]`,
    `[1:v]${move(-1)}[b]`,
    // No grain on the first and last frames, so they are the stills, clean.
    `[a][b]xfade=transition=fade:duration=${last / fps}:offset=0,noise=alls=${grain}:allf=t:enable='between(n,1,${last - 1})',${frameCode(opts.clip, w, h)}[v]`,
  ].join(";")
  return [
    ...["-loop", "1", "-framerate", String(fps), "-t", seconds, "-i", FROM],
    ...["-loop", "1", "-framerate", String(fps), "-t", seconds, "-i", TO],
    ...["-filter_complex", graph, "-map", "[v]", "-frames:v", String(frames), "-r", String(fps)],
    // A master for the delivery encode to work from, well above its crf 23.
    ...["-c:v", "libx264", "-preset", "veryfast", "-crf", "15", "-pix_fmt", "yuv420p", "-an", OUT],
  ]
}

// Black bottom rows with a white block for each set bit: the clip's bits are fixed, the frame's follow `n`.
function frameCode(clip: number, w: number, h: number): string {
  const clipBits = codeBits(clip, 0)
  const boxes = [`drawbox=x=0:y=${h - CODE_ROWS}:w=${w}:h=${CODE_ROWS}:color=black:t=fill`]
  for (let i = 0; i < CODE_BLOCKS; i++) {
    const x = blockStart(i, w)
    const box = `drawbox=x=${x}:y=${h - CODE_ROWS}:w=${blockStart(i + 1, w) - x}:h=${CODE_ROWS}:color=white:t=fill`
    if (i < CLIP_BITS) {
      if (clipBits[i]) boxes.push(box)
    } else {
      boxes.push(`${box}:enable='eq(mod(floor(n/${2 ** (CODE_BLOCKS - 1 - i)}),2),1)'`)
    }
  }
  return boxes.join(",")
}

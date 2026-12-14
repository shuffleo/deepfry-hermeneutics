import { spawn } from "node:child_process"
import { readFile } from "node:fs/promises"
import ffmpegPath from "ffmpeg-static"
import { probeMp4 } from "./mp4"

// ffmpeg-static pins the same ffmpeg on every build machine. It is a build tool only, never shipped.
const FFMPEG = ffmpegPath ?? ""

export async function ffmpeg(args: string[]): Promise<Buffer> {
  if (!FFMPEG) throw new Error("ffmpeg-static has no binary for this platform")
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", ...args], { stdio: ["ignore", "pipe", "pipe"] })
    const out: Buffer[] = []
    const err: Buffer[] = []
    child.stdout.on("data", (d: Buffer) => out.push(d))
    child.stderr.on("data", (d: Buffer) => err.push(d))
    child.on("error", reject)
    child.on("close", (code) => {
      if (code === 0) resolve(Buffer.concat(out))
      else reject(new Error(`ffmpeg ${args.join(" ")}\nexited ${code}: ${Buffer.concat(err).toString().trim()}`))
    })
  })
}

// Decodes the given frame indices of a video to RGB at its own size, in one pass. With `from`, indices count
// from that frame, which ffmpeg seeks to instead of decoding everything before it.
export async function readFrames(file: string, indices: number[], size?: { w: number; h: number }, from?: { frame: number; fps: number }): Promise<Map<number, Buffer>> {
  const wanted = [...new Set(indices)].sort((a, b) => a - b)
  const { w, h } = size ?? (await videoSize(file))
  const select = wanted.map((i) => `eq(n\\,${i})`).join("+")
  // A quarter frame early, so rounding never lands the seek past the frame asked for.
  const seek = from && from.frame > 0 ? ["-ss", String((from.frame - 0.25) / from.fps)] : []
  const raw = await ffmpeg([...seek, "-i", file, "-vf", `select='${select}'`, "-fps_mode", "passthrough", "-frames:v", String(wanted.length), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
  const frameBytes = w * h * 3
  if (raw.length !== frameBytes * wanted.length) {
    throw new Error(`${file}: decoded ${raw.length / frameBytes} of the ${wanted.length} frames asked for (${wanted.join(", ")})`)
  }
  return new Map(wanted.map((index, k) => [index, raw.subarray(k * frameBytes, (k + 1) * frameBytes)]))
}

async function videoSize(file: string): Promise<{ w: number; h: number }> {
  const info = probeMp4(await readFile(file))
  return { w: info.width, h: info.height }
}

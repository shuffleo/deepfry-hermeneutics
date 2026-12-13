// @vitest-environment node
import { mkdtemp, readFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { ffmpeg } from "./ffmpeg"
import { probeMp4 } from "./mp4"

// ffmpeg and sharp share the machine with every other test file.
vi.setConfig({ testTimeout: 60_000 })

let dir: string

async function encode(name: string, args: string[]) {
  const out = path.join(dir, name)
  await ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=112x150:rate=24", "-frames:v", "36", "-pix_fmt", "yuv420p", "-c:v", "libx264", ...args, out])
  return probeMp4(await readFile(out))
}

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "mp4-"))
})

describe("probeMp4", () => {
  it("reads codec, profile, size, frame count and rate", async () => {
    const info = await encode("a.mp4", ["-profile:v", "high", "-g", "12", "-movflags", "+faststart"])
    expect(info).toMatchObject({ codec: "avc1", profile: "High", width: 112, height: 150, frames: 36, fps: 24, faststart: true })
    expect(info.durationMs).toBeCloseTo(1500, 0)
  })

  it("counts keyframes, so the keyframe interval shows", async () => {
    expect((await encode("g12.mp4", ["-g", "12", "-keyint_min", "12", "-sc_threshold", "0"])).keyframes).toBe(3)
    expect((await encode("g1.mp4", ["-g", "1"])).keyframes).toBe(36)
  })

  it("tells a file without faststart from one with it", async () => {
    expect((await encode("slow.mp4", [])).faststart).toBe(false)
  })

  it("rejects bytes that are not an MP4", () => {
    expect(() => probeMp4(new TextEncoder().encode("not a video at all"))).toThrow()
  })
})

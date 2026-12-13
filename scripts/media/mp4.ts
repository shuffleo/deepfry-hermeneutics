// Reads just enough of an MP4's boxes to check a delivery clip: its video track's codec, profile, size,
// frame count, rate and keyframes, and whether `moov` comes before `mdat` (faststart).
export type Mp4Info = {
  codec: string
  profile: string
  width: number
  height: number
  frames: number
  fps: number
  durationMs: number
  keyframes: number
  // 0-based indices of the keyframes, and every sample's size in bytes.
  keyframeAt: number[]
  sampleBytes: number[]
  faststart: boolean
}

type Box = { type: string; start: number; end: number }

const PROFILES: Record<number, string> = { 66: "Baseline", 77: "Main", 88: "Extended", 100: "High", 110: "High 10", 122: "High 4:2:2", 244: "High 4:4:4" }

export function probeMp4(bytes: Uint8Array): Mp4Info {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const top = boxes(view, 0, bytes.byteLength)
  if (top[0]?.type !== "ftyp") throw new Error("not an MP4: it does not start with an ftyp box")
  const moov = top.findIndex((b) => b.type === "moov")
  const mdat = top.findIndex((b) => b.type === "mdat")
  if (moov < 0) throw new Error("not an MP4: it has no moov box")

  const trak = children(view, top[moov]!, "trak").find((t) => handler(view, t) === "vide")
  if (!trak) throw new Error("the MP4 has no video track")
  const mdia = child(view, trak, "mdia")
  const stbl = child(view, child(view, mdia, "minf"), "stbl")

  const tkhd = child(view, trak, "tkhd")
  const tkhdBody = tkhd.start + 8 + 4 + (view.getUint8(tkhd.start + 8) === 1 ? 32 : 20) + 52
  const width = view.getUint32(tkhdBody) / 65536
  const height = view.getUint32(tkhdBody + 4) / 65536

  const mdhd = child(view, mdia, "mdhd")
  const timescale = view.getUint32(mdhd.start + 12 + (view.getUint8(mdhd.start + 8) === 1 ? 16 : 8))

  const stsd = child(view, stbl, "stsd")
  const entry = boxes(view, stsd.start + 16, stsd.end)[0]
  if (!entry) throw new Error("the video track has no sample description")
  let profile = "unknown"
  if (entry.type === "avc1" || entry.type === "avc3") {
    const avcC = boxes(view, entry.start + 8 + 78, entry.end).find((b) => b.type === "avcC")
    if (avcC) profile = PROFILES[view.getUint8(avcC.start + 9)] ?? `profile ${view.getUint8(avcC.start + 9)}`
  }

  const stts = child(view, stbl, "stts")
  let frames = 0
  let ticks = 0
  for (let i = 0, n = view.getUint32(stts.start + 12); i < n; i++) {
    const count = view.getUint32(stts.start + 16 + i * 8)
    frames += count
    ticks += count * view.getUint32(stts.start + 20 + i * 8)
  }

  const stsz = child(view, stbl, "stsz")
  const fixed = view.getUint32(stsz.start + 12)
  const sampleBytes = Array.from({ length: view.getUint32(stsz.start + 16) }, (_, i) => fixed || view.getUint32(stsz.start + 20 + i * 4))

  const stss = children(view, stbl, "stss")[0]
  const keyframeAt = stss
    ? Array.from({ length: view.getUint32(stss.start + 12) }, (_, i) => view.getUint32(stss.start + 16 + i * 4) - 1)
    : Array.from({ length: frames }, (_, i) => i)

  const seconds = ticks / timescale
  return {
    codec: entry.type,
    profile,
    width,
    height,
    frames,
    fps: Math.round((frames / seconds) * 1000) / 1000,
    durationMs: seconds * 1000,
    keyframes: keyframeAt.length,
    keyframeAt,
    sampleBytes,
    faststart: mdat < 0 || moov < mdat,
  }
}

function boxes(view: DataView, start: number, end: number): Box[] {
  const out: Box[] = []
  let at = start
  while (at + 8 <= end) {
    let size = view.getUint32(at)
    const type = String.fromCharCode(view.getUint8(at + 4), view.getUint8(at + 5), view.getUint8(at + 6), view.getUint8(at + 7))
    let header = 8
    if (size === 1) {
      size = Number(view.getBigUint64(at + 8))
      header = 16
    } else if (size === 0) size = end - at
    if (size < header || at + size > end) throw new Error(`the ${JSON.stringify(type)} box at byte ${at} overruns its parent`)
    out.push({ type, start: at + header - 8, end: at + size })
    at += size
  }
  return out
}

// A box's children start after its 8-byte header, which `start` points at even for 64-bit sizes.
function children(view: DataView, parent: Box, type: string): Box[] {
  return boxes(view, parent.start + 8, parent.end).filter((b) => b.type === type)
}

function child(view: DataView, parent: Box, type: string): Box {
  const found = children(view, parent, type)[0]
  if (!found) throw new Error(`the ${parent.type} box has no ${type} box`)
  return found
}

function handler(view: DataView, trak: Box): string {
  const hdlr = children(view, child(view, trak, "mdia"), "hdlr")[0]
  if (!hdlr) return ""
  const at = hdlr.start + 16
  return String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3))
}

import { mediaUrl } from "@/model/media"
import { ms, type Frame, type FrameSrc, type ViewManifest } from "@/model/types"
import type { Player, PlayerSnapshot } from "./player"

// MD6: the mid tier up to this many device pixels across the stage, full above.
const MID_MAX_DEVICE_PX = 1008

// A player that holds frame 1 and ignores every event: the stage, LCD and timeline render against it until the
// engine lands.
export function createStillPlayer(manifest: ViewManifest): Player {
  const snapshot: PlayerSnapshot = { state: { tag: "paused", at: ms(0) }, at: ms(0) }
  return {
    mount: (canvas) => drawStill(canvas, manifest.frames[0]!),
    send() {},
    snapshot: () => snapshot,
    subscribe: () => () => {},
    onTransport: () => () => {},
  }
}

function drawStill(canvas: HTMLCanvasElement, frame: Frame): () => void {
  let stopped = false
  let wanted: keyof FrameSrc | null = null
  let image: HTMLImageElement | null = null

  const draw = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    const tier = w * devicePixelRatio <= MID_MAX_DEVICE_PX ? "mid" : "full"
    if (tier !== wanted) load((wanted = tier))
    if (!image) return
    // The backing store never outgrows the source.
    const bw = Math.min(Math.round(w * devicePixelRatio), image.naturalWidth)
    const bh = Math.round((bw * h) / w)
    if (canvas.width !== bw || canvas.height !== bh) Object.assign(canvas, { width: bw, height: bh })
    canvas.getContext("2d")?.drawImage(image, 0, 0, bw, bh)
  }

  const load = (tier: keyof FrameSrc) => {
    const next = new Image()
    next.src = mediaUrl(frame.F_Src[tier])
    next.decode().then(
      () => {
        if (stopped || tier !== wanted) return
        image = next
        draw()
      },
      (e: unknown) => {
        if (!stopped) console.error(`stage: ${next.src} did not decode`, e)
      },
    )
  }

  const observer = new ResizeObserver(draw)
  observer.observe(canvas)
  return () => {
    stopped = true
    observer.disconnect()
  }
}

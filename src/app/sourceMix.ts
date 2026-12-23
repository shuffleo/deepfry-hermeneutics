import { cubicBezier, type Ease } from "@/model/ease"
import type { Player } from "@/engine/player"

/** Pixel buffers are held only for the duration of the source switch. */
export type SourceMix = {
  token: number
  outgoing: HTMLCanvasElement
  incoming?: HTMLCanvasElement
  readyAt?: number
  duration: number
  ease: Ease
}

export function mixProgress(mix: SourceMix, now: number) {
  if (!mix.incoming || mix.readyAt === undefined) return 0
  if (mix.duration <= 0 || now >= mix.readyAt + mix.duration) return 1
  return Math.max(0, Math.min(1, cubicBezier(mix.ease)((now - mix.readyAt) / mix.duration)))
}

export function makePicture(width: number, height: number) {
  // Only stage-sized pixels are useful for this transient effect.
  const scale = Math.min(1, 1200 / Math.max(width, height, 1))
  const result = document.createElement("canvas")
  result.width = Math.max(1, Math.round(width * scale))
  result.height = Math.max(1, Math.round(height * scale))
  return result
}

/** Preserve the actual zoomed rendered picture, or the decoded DOM fallback. */
export function freezeScreen(player: Player, screen: HTMLElement | null): HTMLCanvasElement | null {
  if (!screen || typeof CanvasRenderingContext2D === "undefined") return null
  try {
    const rendered = player.freezePicture?.()
    if (rendered) return rendered
  } catch { /* The decoded DOM picture remains available if GPU copying fails. */ }
  try {
    const image = [...screen.querySelectorAll<HTMLImageElement>('[data-part="fallback-picture"] img, [data-part="poster"]')]
      .reverse().find(img => img.complete && img.naturalWidth > 0)
    if (!image) return null
    const rect = screen.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    const result = makePicture(rect.width, rect.height)
    const ctx = result.getContext("2d")
    if (!ctx) return null
    const img = image.getBoundingClientRect()
    const kx = result.width / rect.width, ky = result.height / rect.height
    ctx.fillStyle = "#000"
    ctx.fillRect(0, 0, result.width, result.height)
    const fit = Math.max(img.width / image.naturalWidth, img.height / image.naturalHeight)
    const w = image.naturalWidth * fit, h = image.naturalHeight * fit
    ctx.drawImage(image, (img.left - rect.left + (img.width - w) / 2) * kx, (img.top - rect.top + (img.height - h) / 2) * ky, w * kx, h * ky)
    return result
  } catch {
    return null
  }
}

/** Exactly two tiled copies, like a continuous CRT vertical roll. Both copies
 * use the same blend weights so the source never jumps at the seam. */
export function drawWrapped(ctx: CanvasRenderingContext2D, picture: CanvasImageSource, width: number, height: number, offset: number) {
  const y = ((offset % height) + height) % height - height
  ctx.drawImage(picture, 0, y, width, height)
  ctx.drawImage(picture, 0, y + height, width, height)
}

export function drawMix(ctx: CanvasRenderingContext2D, mix: SourceMix, now: number, offset = 0) {
  const { width, height } = ctx.canvas
  ctx.globalAlpha = 1
  drawWrapped(ctx, mix.outgoing, width, height, offset)
  if (mix.incoming) {
    ctx.globalAlpha = mixProgress(mix, now)
    drawWrapped(ctx, mix.incoming, width, height, offset)
    ctx.globalAlpha = 1
  }
}

/** Interrupted source switches start from the interpolated picture, not a stale
 * source, and don't bake the roll into the buffer a second time. */
export function freezeMix(mix: SourceMix, now: number): HTMLCanvasElement {
  if (!mix.incoming) return mix.outgoing
  const result = makePicture(mix.outgoing.width, mix.outgoing.height)
  const ctx = result.getContext("2d")
  if (!ctx) return mix.incoming
  drawMix(ctx, mix, now)
  return result
}

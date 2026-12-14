// A crossfade from the frame on screen: a 2D copy of the canvas laid over it, fading out while the canvas draws on
// underneath. The skim's leave and entry use it, and so does a reduced-motion tap's cut. The copy is in the page only
// while it fades, so the stage holds one canvas the rest of the time.
export type Fade = {
  // Copies what the canvas holds now, so call it in the same task as the draw of the outgoing frame.
  start(now: number, durationMs: number): void
  step(now: number): void
  active(): boolean
  clear(): void
}

export function createFade(canvas: HTMLCanvasElement): Fade {
  const el = document.createElement("canvas")
  el.setAttribute("aria-hidden", "true")
  el.dataset.part = "stage-fade"
  Object.assign(el.style, { position: "absolute", inset: "0", pointerEvents: "none" })
  let fade: { startedAt: number; durationMs: number } | null = null

  const clear = () => {
    fade = null
    el.remove()
  }

  return {
    start(now, durationMs) {
      const ctx = durationMs > 0 ? el.getContext("2d") : null
      if (!ctx || !canvas.width || !canvas.height) return clear()
      if (el.width !== canvas.width || el.height !== canvas.height) Object.assign(el, { width: canvas.width, height: canvas.height })
      ctx.globalCompositeOperation = "copy"
      ctx.drawImage(canvas, 0, 0)
      fade = { startedAt: now, durationMs }
      el.style.opacity = "1"
      if (!el.isConnected) canvas.after(el)
    },
    step(now) {
      if (!fade) return
      const p = (now - fade.startedAt) / fade.durationMs
      if (p >= 1) clear()
      else el.style.opacity = String(1 - Math.max(0, p))
    },
    active: () => fade !== null,
    clear,
  }
}

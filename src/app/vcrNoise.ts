/**
 * Adaptation of Mobius1's public MIT-licensed "Old TV and VCR Effects in JS
 * and CSS", https://codepen.io/Mobius1/pen/ZNgwbr.
 *
 * Keeps the Pen's black random-alpha snow on gray, paired tracking bands,
 * two-pixel white seeds and random horizontal dot tails. Ported to the
 * app's responsive, persistent canvas lifecycle instead of reparenting DOM.
 * See THIRD_PARTY_LICENSES.md.
 */

export function snowFrame(pixels: ImageData, random = Math.random) {
  // RGB remains black throughout; each pixel carries independently random alpha.
  const data = pixels.data
  for (let i = 3; i < data.length; i += 4) data[i] = Math.floor(random() * 256)
}

export function trackingFrame(ctx: CanvasRenderingContext2D, tracking: number, age: number, random = Math.random) {
  const w = ctx.canvas.width, h = ctx.canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = "#fff"
  const sample = (a: number, b: number) => a + (b - a) * random()
  const write = (x: number, y: number) => {
    ctx.fillRect(x, y, 2, 2)
    const direction = random() < .5 ? -1 : 1
    const count = Math.floor(sample(1, 51))
    for (let j = 0; j < count; j++) {
      x += direction * Math.floor(sample(1, 5))
      // Decreasing radius, irregularly spaced squares, like the Pen's tails.
      const size = Math.max(0, Math.floor(sample(2 - j * .1, 2 - j * .01)))
      if (size > 0) ctx.fillRect(x, y, size, size)
    }
  }
  // Tracking is the original 0–400 control, not a normalized opacity. Its
  // opposite band is 400 - tracking; the bands narrow as their rows progress.
  for (let i = 0; i < Math.round(age); i++) {
    const x = random() * w
    write(x, sample((tracking + i * 3) / 400 * h, h))
    write(x, sample(0, (400 - tracking - i * 3) / 400 * h))
  }
}

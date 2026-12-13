import sharp from "sharp"
import { dhashDistance, toGray, type Gray } from "../../scripts/media/image"

// The bezel rounds the stage's corners and a screenshot rounds its clip out to whole pixels, so both pictures drop the
// same share of border before they are compared.
const INSET = 0.04

async function innerGray(input: Buffer | string): Promise<Gray> {
  const { width, height } = await sharp(input).metadata()
  const dx = Math.round(width * INSET)
  const dy = Math.round(height * INSET)
  const { data, info } = await sharp(input)
    .removeAlpha()
    .extract({ left: dx, top: dy, width: width - 2 * dx, height: height - 2 * dy })
    .raw()
    .toBuffer({ resolveWithObject: true })
  return toGray(data, info.width, info.height)
}

// dHash distance between a stage screenshot and a still file.
export async function stillDistance(screenshot: Buffer, still: string): Promise<number> {
  return dhashDistance(await innerGray(screenshot), await innerGray(still))
}

import sharp from "sharp"
import { dhashDistance, toGray, type Gray } from "../../scripts/media/image"

// The bezel rounds the stage's corners and a screenshot rounds its clip out to whole pixels, so both pictures drop the
// same share of border before they are compared.
const INSET = 0.04

async function innerGray(input: Buffer | string, aspect?: number): Promise<Gray> {
  const { width, height } = await sharp(input).metadata()
  const coverWidth = aspect ? Math.min(width, Math.round(height * aspect)) : width
  const coverHeight = aspect ? Math.min(height, Math.round(width / aspect)) : height
  const dx = Math.round(coverWidth * INSET)
  const dy = Math.round(coverHeight * INSET)
  const { data, info } = await sharp(input)
    .removeAlpha()
    .extract({
      left: Math.floor((width - coverWidth) / 2) + dx,
      top: Math.floor((height - coverHeight) / 2) + dy,
      width: coverWidth - 2 * dx,
      height: coverHeight - 2 * dy,
    })
    .raw()
    .toBuffer({ resolveWithObject: true })
  return toGray(data, info.width, info.height)
}

// dHash distance between a stage screenshot and a still file.
export async function stillDistance(screenshot: Buffer, still: string): Promise<number> {
  // The hardware is 3:4 regardless of the native still's aspect.
  return dhashDistance(await innerGray(screenshot), await innerGray(still, 3 / 4))
}

export async function stageDistance(before: Buffer, after: Buffer): Promise<number> {
  return dhashDistance(await innerGray(before), await innerGray(after))
}

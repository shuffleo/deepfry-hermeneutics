// Manifest paths are relative to /media/, where the build publishes the tiers and clips.
export function mediaUrl(src: string): string {
  return `/media/${src}`
}

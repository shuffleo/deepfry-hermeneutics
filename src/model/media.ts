// Manifest paths are relative to /media/, where the build publishes the tiers.
export function mediaUrl(src: string): string {
  return `/media/${src}`
}

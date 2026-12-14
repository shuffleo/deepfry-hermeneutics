import path from "node:path"

export const ROOT = path.resolve(import.meta.dirname, "../..")
export const STILLS_DIR = path.join(ROOT, "stills")
export const CONTENT_DIR = path.join(ROOT, "content")
// Served at /media/. Everything in it is build output except committed Kling clips (pr-19).
export const MEDIA_DIR = path.join(ROOT, "public/media")
// Served at /dev-media/ on dev and preview builds, for the /dev/ pages.
export const DEV_MEDIA_DIR = path.join(ROOT, "public/dev-media")
// Keyed by source hash, so a rebuild with unchanged sources reuses every derivative and clip.
export const CACHE_DIR = path.join(ROOT, "node_modules/.cache/hk-media")
export const OUT_DIR = path.join(ROOT, "out")

// Production builds (Workers Builds of main, or the Pages production branch) leave out test views and the
// /dev/ pages' media.
export function isProductionBuild(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.WORKERS_CI_BRANCH === "main" || env.CF_PAGES_BRANCH === "production" || env.HK_BUILD === "production"
}

export function stillPath(round: number): string {
  return path.join(STILLS_DIR, `${pad(round)}.jpeg`)
}

export function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export function pairName(from: number): string {
  return `${pad(from)}-${pad(from + 1)}`
}

import { rm } from "node:fs/promises"
import path from "node:path"
import type { Plugin } from "vite"

// `pnpm build:production` writes here and `pnpm preview:production` serves it, for @launch and `pnpm size`. It runs
// Vite only, on the media `pnpm build` derived: a production prebuild differs only by the files dropDevPublic drops.
export const PRODUCTION_OUT_DIR = "dist-production"
export const PRODUCTION_PORT = 4174
export const PRODUCTION_URL = `http://localhost:${PRODUCTION_PORT}`

// Public files only developer mode uses: the playback probe page and the /dev/ pages' media.
export const DEV_PUBLIC = ["probe", "dev-media"]

// DV9: production builds copy public/ like any build, then drop what only developer mode opens.
export function dropDevPublic(): Plugin {
  let outDir = ""
  return {
    name: "hk:drop-dev-public",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      for (const dir of DEV_PUBLIC) await rm(path.join(outDir, dir), { recursive: true, force: true })
    },
  }
}

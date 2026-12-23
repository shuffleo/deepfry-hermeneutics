// Vite copies the public frames into each build. Reuse those bytes in the CI
// archive while keeping all three paths available to the browser servers.
import { link, readdir, unlink } from "node:fs/promises"
import path from "node:path"

const build = process.argv[2]
if (build !== "dist" && build !== "dist-production") throw new Error("Usage: link-ci-frames.mjs dist|dist-production")

for (const view of await readdir(path.join(build, "media"), { withFileTypes: true })) {
  if (!view.isDirectory()) continue
  const target = path.join(build, "media", view.name, "frames")
  const entries = await readdir(target, { withFileTypes: true }).catch(error => {
    if (error.code !== "ENOENT") throw error
    return []
  })
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".webp")) continue
    const file = path.join(target, entry.name)
    await unlink(file)
    await link(path.join("public", "media", view.name, "frames", entry.name), file)
  }
}

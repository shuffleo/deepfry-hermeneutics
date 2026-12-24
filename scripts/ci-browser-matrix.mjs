import { execFileSync } from "node:child_process"
import { appendFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

// Only skip the standalone demo for changes that cannot affect its behavior.
// Unknown paths (or an unavailable PR diff) opt in.
const proseOnly = /^(?:(?:README|AGENTS|THIRD_PARTY_LICENSES)\.md|planning\/[^]*\.md|analysis\/[^]*\.md)$/

export function browserMatrix({ pullRequest, full, changed = null }) {
  const include = []
  function add(project, browser, shards, demo = "all") {
    for (let i = 1; i <= shards; i++) {
      include.push({ project, browser, shard: `${i}/${shards}`, index: i, demo })
    }
  }

  add("desktop-chromium", "chromium", 3, pullRequest ? "exclude" : "all")
  add("iphone-16", "webkit", 2, pullRequest ? "exclude" : "all")
  if (pullRequest) {
    if (!changed?.length || changed.some((path) => !proseOnly.test(path))) {
      add("desktop-chromium", "chromium", 1, "only")
    }
  } else {
    add("desktop-webkit", "webkit", full ? 3 : 1)
    add("desktop-firefox", "firefox", full ? 2 : 1)
    add("ipad-pro-11", "webkit", full ? 2 : 1)
  }
  return { include }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pullRequest = process.env.GITHUB_EVENT_NAME === "pull_request"
  let changed = null
  if (pullRequest) {
    try {
      // GitHub checks out a synthetic merge commit; its first parent is the base.
      changed = execFileSync("git", ["diff", "--name-only", "--no-renames", "-z", "HEAD^1", "HEAD"], { encoding: "utf8" })
        .split("\0").filter(Boolean)
    } catch { /* No base commit: run the demo lane. */ }
  }
  const matrix = browserMatrix({ pullRequest, full: process.env.FULL_MATRIX === "true", changed })
  appendFileSync(process.env.GITHUB_OUTPUT, `browser_matrix=${JSON.stringify(matrix)}\n`)
}

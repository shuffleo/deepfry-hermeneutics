import assert from "node:assert/strict"
import test from "node:test"
import { browserMatrix } from "./ci-browser-matrix.mjs"

const demoJobs = (changed) => browserMatrix({ pullRequest: true, changed }).include.filter(({ demo }) => demo === "only")

test("PRs shard Chromium and mobile WebKit independently", () => {
  const { include } = browserMatrix({ pullRequest: true, changed: ["README.md"] })
  assert.deepEqual(include.map(({ project, browser, shard, demo }) => [project, browser, shard, demo]), [
    ["desktop-chromium", "chromium", "1/3", "exclude"],
    ["desktop-chromium", "chromium", "2/3", "exclude"],
    ["desktop-chromium", "chromium", "3/3", "exclude"],
    ["iphone-16", "webkit", "1/2", "exclude"],
    ["iphone-16", "webkit", "2/2", "exclude"],
  ])
})

test("standalone demos run for shared code, demo changes and unknown diffs, but not prose-only PRs", () => {
  assert.equal(demoJobs(["README.md", "planning/notes.md"]).length, 0)
  for (const changed of [null, [], ["src/demo/Reel.tsx"], ["src/motion/gsap.ts"], ["e2e/loupe.spec.ts"], ["vite.config.ts"]]) {
    assert.equal(demoJobs(changed).length, 1)
  }
})

test("main and manual runs retain all five projects and full mode splits expensive projects further", () => {
  for (const [full, counts] of [[false, [3, 2, 1, 1, 1]], [true, [3, 2, 3, 2, 2]]]) {
    const { include } = browserMatrix({ pullRequest: false, full })
    const projects = ["desktop-chromium", "iphone-16", "desktop-webkit", "desktop-firefox", "ipad-pro-11"]
    assert.deepEqual(projects.map((project) => include.filter((job) => job.project === project).length), counts)
    assert.equal(include.length, counts.reduce((a, b) => a + b))
    assert.ok(include.every(({ demo }) => demo === "all"))
  }
})

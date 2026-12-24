import { defineConfig, type Project } from "@playwright/test"
import { DEVICES, TOUCH_THROTTLED } from "./e2e/devices"
import { PRODUCTION_URL } from "./vite-plugins/launch"

// @perf and @flash run only when named, as in PW_TAGS=@perf.
const opted = new Set(process.env.PW_TAGS?.split(",") ?? [])
const skipped = ["@perf", "@flash"].filter((t) => !opted.has(t))
if (process.env.PW_DEMO === "exclude") skipped.push("@demo")
const grepInvert = skipped.length ? new RegExp(skipped.join("|")) : undefined
const grep = process.env.PW_DEMO === "only" ? /@demo/ : undefined

const shard = /^(\d+)\/(\d+)$/.exec(process.env.PW_SHARD ?? "")
const focused = process.env.PW_COVERAGE === "focused" && !opted.size
const prebuilt = process.env.PW_BUILD_READY === "1"

// Chromium runs the full suite. The other projects cover their browser and device differences.
const desktopCoverage = /\/(?:smoke|layout|pagewheel|play|loupe|hover|intro-auto|outro)\.spec\.ts$/
const phoneCoverage = /\/(?:smoke|layout|pagewheel|play|zoom|bbox|panel|counts|tag-analysis|findings|metrics|about|delight-panel|intro-auto)\.spec\.ts$/
const tabletCoverage = /\/(?:smoke|layout|pagewheel|zoom|bbox|panel|counts|findings|metrics|intro-auto)\.spec\.ts$/
const coverage: Partial<Record<keyof typeof DEVICES, RegExp>> = {
  "desktop-webkit": desktopCoverage,
  "desktop-firefox": desktopCoverage,
  "iphone-16": phoneCoverage,
  "ipad-pro-11": tabletCoverage,
}

const projects: Project[] = [
  ...Object.entries(DEVICES).map(([device, use]) => ({
    name: device,
    use,
    grep,
    grepInvert,
    testMatch: focused ? coverage[device as keyof typeof DEVICES] : undefined,
  })),
  { name: "touch-throttled", use: TOUCH_THROTTLED, grep: /@perf|@pinch/, grepInvert },
]

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  shard: shard ? { current: Number(shard[1]), total: Number(shard[2]) } : null,
  use: {
    baseURL: "http://localhost:4173",
    trace: "retain-on-failure",
  },
  projects,
  webServer: [
    { command: "pnpm preview", url: "http://localhost:4173", reuseExistingServer: !process.env.CI },
    {
      command: prebuilt
        ? "pnpm exec vite preview --outDir dist-production --port 4174 --strictPort --bypass-lock"
        : "pnpm preview:production",
      url: PRODUCTION_URL,
      reuseExistingServer: !process.env.CI,
    },
  ],
})

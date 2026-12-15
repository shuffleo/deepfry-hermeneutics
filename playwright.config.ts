import { defineConfig, type Project } from "@playwright/test"
import { DEVICES, TOUCH_THROTTLED } from "./e2e/devices"
import { PRODUCTION_URL } from "./vite-plugins/launch"

// @perf and @flash run only when named, as in PW_TAGS=@perf.
const opted = new Set(process.env.PW_TAGS?.split(",") ?? [])
const skipped = ["@perf", "@flash"].filter((t) => !opted.has(t))
const grepInvert = skipped.length ? new RegExp(skipped.join("|")) : undefined

const shard = /^(\d+)\/(\d+)$/.exec(process.env.PW_SHARD ?? "")

const projects: Project[] = [
  ...Object.entries(DEVICES).map(([device, use]) => ({ name: device, use, grepInvert })),
  { name: "touch-throttled", use: TOUCH_THROTTLED, grep: /@perf|@pinch/, grepInvert },
]

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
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
    // @launch: the build Workers Builds makes of main, with developer mode compiled out, built fresh from this checkout.
    { command: "pnpm preview:production", url: PRODUCTION_URL, reuseExistingServer: !process.env.CI },
  ],
})

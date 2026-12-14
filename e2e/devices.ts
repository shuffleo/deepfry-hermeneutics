import { devices } from "@playwright/test"

export const DESKTOP_VIEWPORT = { width: 1440, height: 900 }

// The iPad Pro 11's Safari viewport in each orientation. Leo's first /probe/ run on the iPad measures it; until it
// arrives these are the fallback from Playwright's iPad Pro 11 profiles, and his numbers replace them here.
export const IPAD_VIEWPORT = {
  portrait: { width: 834, height: 1194 },
  landscape: { width: 1194, height: 834 },
}

export const DEVICES = {
  "desktop-chromium": { ...devices["Desktop Chrome"], viewport: DESKTOP_VIEWPORT },
  "desktop-webkit": { ...devices["Desktop Safari"], viewport: DESKTOP_VIEWPORT },
  "desktop-firefox": { ...devices["Desktop Firefox"], viewport: DESKTOP_VIEWPORT },
  "iphone-16": devices["iPhone 16"],
  "ipad-pro-11": { ...devices["iPad Pro 11"], viewport: IPAD_VIEWPORT.portrait },
}

export type DeviceName = keyof typeof DEVICES

// Chromium at the iPhone 16's viewport with touch; @perf specs add the 4x CPU throttle and the 10 Mbps, 100 ms network over CDP.
export const TOUCH_THROTTLED = {
  ...devices["Desktop Chrome"],
  viewport: devices["iPhone 16"].viewport,
  deviceScaleFactor: devices["iPhone 16"].deviceScaleFactor,
  isMobile: true,
  hasTouch: true,
}

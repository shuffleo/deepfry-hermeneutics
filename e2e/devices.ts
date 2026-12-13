import { devices } from "@playwright/test"

export const DESKTOP_VIEWPORT = { width: 1440, height: 900 }

// pr-04 pins ipad-pro-11 to the Safari viewport Leo's first probe run measures.
export const DEVICES = {
  "desktop-chromium": { ...devices["Desktop Chrome"], viewport: DESKTOP_VIEWPORT },
  "desktop-webkit": { ...devices["Desktop Safari"], viewport: DESKTOP_VIEWPORT },
  "desktop-firefox": { ...devices["Desktop Firefox"], viewport: DESKTOP_VIEWPORT },
  "iphone-16": devices["iPhone 16"],
  "ipad-pro-11": devices["iPad Pro 11"],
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

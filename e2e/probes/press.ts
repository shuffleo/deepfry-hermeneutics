import type { Locator, Page } from "@playwright/test"

// A press held for `ms` on an element: the mouse on desktops. Playwright has no long press for touch and WebKit has
// no CDP, so touch profiles get the touch pointer events and the click a finger would make, dispatched on the element.
export async function longPress(page: Page, target: Locator, ms: number, touch: boolean) {
  const b = (await target.boundingBox())!
  const at = { clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 }
  if (!touch) {
    await page.mouse.move(at.clientX, at.clientY)
    await page.mouse.down()
    await page.waitForTimeout(ms)
    await page.mouse.up()
    return
  }
  const pointer = { ...at, pointerId: 11, pointerType: "touch", isPrimary: true, button: 0 }
  await target.dispatchEvent("pointerdown", { ...pointer, buttons: 1 })
  await page.waitForTimeout(ms)
  await target.dispatchEvent("pointerup", { ...pointer, buttons: 0 })
  await target.dispatchEvent("click", { ...at, detail: 1 })
}

import { devPage } from "./flag"

describe("devPage", () => {
  it("routes /dev/contact-sheet/, with or without the trailing slash", () => {
    expect(devPage("/dev/contact-sheet/", true)).toBe("contact-sheet")
    expect(devPage("/dev/contact-sheet", true)).toBe("contact-sheet")
  })

  it("routes /dev/analysis/, with or without the trailing slash", () => {
    expect(devPage("/dev/analysis/", true)).toBe("analysis")
    expect(devPage("/dev/analysis", true)).toBe("analysis")
  })

  it("leaves every other path to the editor, the removed clips page included", () => {
    expect(devPage("/", true)).toBeNull()
    expect(devPage("/dev/", true)).toBeNull()
    expect(devPage("/dev/contact-sheet/extra", true)).toBeNull()
    expect(devPage("/dev/clips/", true)).toBeNull()
  })

  it("serves no /dev/ page on production builds", () => {
    expect(devPage("/dev/contact-sheet/", false)).toBeNull()
    expect(devPage("/dev/analysis/", false)).toBeNull()
  })
})

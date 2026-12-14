import { devPage } from "./flag"

describe("devPage", () => {
  it("routes /dev/contact-sheet/ and /dev/clips/, with or without the trailing slash", () => {
    expect(devPage("/dev/contact-sheet/", true)).toBe("contact-sheet")
    expect(devPage("/dev/clips", true)).toBe("clips")
  })

  it("leaves every other path to the editor", () => {
    expect(devPage("/", true)).toBeNull()
    expect(devPage("/dev/", true)).toBeNull()
    expect(devPage("/dev/clips/extra", true)).toBeNull()
  })

  it("serves no /dev/ page on production builds", () => {
    expect(devPage("/dev/clips/", false)).toBeNull()
  })
})

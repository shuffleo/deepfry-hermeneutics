import { devFlag, devPage } from "./flag"

describe("devFlag", () => {
  it("reads ?devmode=true on dev and preview builds", () => {
    expect(devFlag("?devmode=true", true)).toBe(true)
    expect(devFlag("?v=hk.nano-banana-pro&devmode=true", true)).toBe(true)
    expect(devFlag("", true)).toBe(false)
    expect(devFlag("?devmode=1", true)).toBe(false)
  })

  it("reads false in a production build whatever the URL holds", () => {
    for (const search of ["?devmode=true", "?v=hk.nano-banana-pro&devmode=true&intro=skip", "?devmode=true&devmode=true", ""])
      expect(devFlag(search, false), search).toBe(false)
  })

  it("follows the build's constant by default, true under Vitest as under `pnpm dev`", () => {
    expect(__HK_DEVMODE__).toBe(true)
    expect(devFlag("?devmode=true")).toBe(true)
    expect(devPage("/dev/analysis/")).toBe("analysis")
  })
})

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

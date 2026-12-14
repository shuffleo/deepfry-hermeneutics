import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Icon as KitIcon } from "@/kit/ui/icon"
import { Icon } from "./Icon"
import manifest from "./icons.json"
import * as paths from "./paths"

const svgs = import.meta.glob<string>("./svg/*.svg", { query: "?raw", import: "default", eager: true })

describe("icons", () => {
  it("has a committed SVG and a generated path for every name in icons.json", () => {
    for (const name of manifest.names) {
      expect(svgs[`./svg/${name}.svg`], name).toContain('viewBox="0 -960 960 960"')
      expect((paths as Record<string, string>)[name], name).toMatch(/^[Mm][\d.-]/)
    }
    expect(Object.keys(paths).sort()).toEqual([...manifest.names].sort())
  })

  it("draws at 24 px on the Material grid", () => {
    const { container } = render(<Icon name="code" />)
    const svg = container.querySelector("svg")!
    expect(svg.getAttribute("viewBox")).toBe("0 -960 960 960")
    expect(svg.style.width).toBe("24px")
    expect(svg.getAttribute("aria-hidden")).toBe("true")
  })

  it("throws on a name it does not know", () => {
    expect(() => render(<Icon name={"no_such_icon" as never} />)).toThrow('no icon named "no_such_icon"')
  })
})

describe("kit icon adapter", () => {
  it("draws kit names with Material Symbols", () => {
    const { container } = render(<KitIcon name="prev" />)
    expect(container.querySelector('[data-kit="icon"][data-icon="prev"] path')?.getAttribute("d")).toBe(paths.chevron_left)
  })

  it("throws on an unmapped name", () => {
    expect(() => render(<KitIcon name={"record" as never} />)).toThrow('kit icon "record" has no Material Symbol')
  })
})

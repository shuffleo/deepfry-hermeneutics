import { describe, expect, it } from "vitest"

// TL1, TL7: the analyzer never imports from src/demo/. The repo runs no linter, so this test holds that line.
const outside = import.meta.glob<string>(["/src/**/*.{ts,tsx,css}", "!/src/demo/**"], { query: "?raw", import: "default", eager: true })
const DEMO_IMPORT = /(?:from\s*|import\s*\(?\s*)["'](?:@\/demo(?:\/|["'])|(?:\.\.?\/)+(?:\.\.\/)*demo\/)/

describe("the demo boundary", () => {
  it("finds the analyzer's sources", () => {
    expect(Object.keys(outside)).toContain("/src/app/Editor.tsx")
    expect(Object.keys(outside).some((f) => f.startsWith("/src/demo/"))).toBe(false)
  })

  it("has no file outside src/demo/ importing from it", () => {
    const offenders = Object.entries(outside)
      .filter(([, text]) => DEMO_IMPORT.test(text))
      .map(([file]) => file)
    expect(offenders).toEqual([])
  })

  it("catches the import forms it guards against", () => {
    for (const line of ['import { Demo } from "@/demo/Demo"', 'import x from "../demo/settings"', 'await import("@/demo/Demo")', 'import "../../demo/scrub.css"'])
      expect(DEMO_IMPORT.test(line), line).toBe(true)
    for (const line of ['import { x } from "@/app/demo-ish"', 'import { y } from "./demoted"'])
      expect(DEMO_IMPORT.test(line), line).toBe(false)
  })
})

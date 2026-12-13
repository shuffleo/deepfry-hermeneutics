import { describe, expect, it } from "vitest"
import { round, type Round } from "@/model/types"
import { DEFAULTS } from "@/settings/file"
import { decodeWindow } from "./decode"

const r = (...xs: number[]) => xs.map(round)
const window = (at: number, layout: "phone" | "tablet" | "short" | "desktop", recent: Round[] = []) =>
  decodeWindow({ at: round(at), layout, recent, rounds: 50 }, DEFAULTS)

describe("the decode window (MD5)", () => {
  it("keeps one frame either side on phones, tablets and short layouts", () => {
    for (const layout of ["phone", "tablet", "short"] as const) expect(window(10, layout)).toEqual(r(9, 10, 11))
  })

  it("keeps three either side on desktops", () => {
    expect(window(10, "desktop")).toEqual(r(7, 8, 9, 10, 11, 12, 13))
  })

  it("adds the last two tapped frames on touch layouts and the last four on desktops", () => {
    const taps = r(40, 2, 25, 33, 46)
    expect(window(10, "phone", taps)).toEqual(r(9, 10, 11, 33, 46))
    expect(window(10, "desktop", taps)).toEqual(r(2, 7, 8, 9, 10, 11, 12, 13, 25, 33, 46))
  })

  it("stops at the first and last frames", () => {
    expect(window(1, "tablet")).toEqual(r(1, 2))
    expect(window(50, "desktop")).toEqual(r(47, 48, 49, 50))
  })
})

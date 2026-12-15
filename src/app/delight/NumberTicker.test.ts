import { odometer, padded } from "./NumberTicker"

describe("NumberTicker's odometer", () => {
  it("stands each column on its digit for a whole number", () => {
    expect(odometer(0, 2)).toEqual([0, 0])
    expect(odometer(7, 2)).toEqual([0, 7])
    expect(odometer(42, 2)).toEqual([4, 2])
    expect(odometer(50, 2)).toEqual([5, 0])
  })

  it("rolls the ones between numbers, and the tens only while the ones roll from 9 to 0", () => {
    expect(odometer(7.25, 2)).toEqual([0, 7.25])
    expect(odometer(9.5, 2)).toEqual([0.5, 9.5])
    expect(odometer(10, 2)).toEqual([1, 0])
    expect(odometer(18.5, 2)).toEqual([1, 8.5])
    expect(odometer(19.75, 2)).toEqual([1.75, 9.75])
  })

  it("moves every column one way only as the value rises", () => {
    let last = odometer(1, 2)
    for (let v = 1; v <= 50; v += 0.01) {
      const now = odometer(v, 2)
      now.forEach((pos, i) => {
        const before = last[i]!
        // A column that rolled past 9 wraps from 10 back to 0, the same digit.
        const moved = pos >= before ? pos - before : pos + 10 - before
        expect(moved, `column ${i} at ${v.toFixed(2)}`).toBeLessThan(0.5)
      })
      last = now
    }
  })

  it("pads to two places, as the counter shows round 01 to 50", () => {
    expect(padded(1, 2)).toBe("01")
    expect(padded(49.6, 2)).toBe("50")
  })
})

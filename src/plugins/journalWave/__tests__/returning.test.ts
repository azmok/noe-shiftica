import { beforeEach, expect, it } from "vitest"
import { clearReturning, isReturning, setReturning } from "../returning"

beforeEach(clearReturning)

it("knows the article Back went to, also when it takes seconds to come", () => {
    setReturning("/blog/026", 1000)
    expect(isReturning("/blog/026", 9000)).toBe(true)
    expect(isReturning("/blog/026", 9001)).toBe(true) // effects may run twice
})
it("is not returning by itself, after a tap, or long after", () => {
    expect(isReturning("/blog/026")).toBe(false)
    setReturning("/blog/026", 1000)
    clearReturning()
    expect(isReturning("/blog/026", 1001)).toBe(false)
    setReturning("/blog/026", 1000)
    expect(isReturning("/blog/026", 32000)).toBe(false)
})
it("ends when another article is drawn first", () => {
    setReturning("/blog/026", 1000)
    expect(isReturning("/blog/027", 1100)).toBe(false)
    expect(isReturning("/blog/026", 1200)).toBe(false)
})

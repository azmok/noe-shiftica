import { describe, expect, it } from "vitest"
import { isDoubleTap } from "../blankTap"
import { growFrames } from "../navMorph"

describe("isDoubleTap", () => {
    const a = { t: 1000, x: 100, y: 100 }
    it("needs a first tap", () => expect(isDoubleTap(null, a)).toBe(false))
    it("two quick taps close together", () => expect(isDoubleTap(a, { t: 1250, x: 110, y: 95 })).toBe(true))
    it("too slow", () => expect(isDoubleTap(a, { t: 1400, x: 100, y: 100 })).toBe(false))
    it("too far apart", () => expect(isDoubleTap(a, { t: 1100, x: 160, y: 100 })).toBe(false))
    it("empty input: same tap twice is not a double tap", () => expect(isDoubleTap(a, a)).toBe(false))
})

describe("growFrames", () => {
    const box = { left: 10, top: 500, width: 66, height: 400, radius: 24 }
    const f = growFrames({ x: 300, y: 200 }, box)
    it("starts as a small sphere at the tap", () => {
        expect(parseFloat(f[0].left as string) + parseFloat(f[0].width as string) / 2).toBeCloseTo(300)
        expect(f[0].borderRadius).toBe(`${parseFloat(f[0].width as string) / 2}px`)
    })
    it("ends exactly on the nav box", () => {
        const last = f[f.length - 1]
        expect([last.left, last.top, last.width, last.height, last.borderRadius]).toEqual(["10px", "500px", "66px", "400px", "24px"])
    })
    it("offsets rise from 0 to 1", () => {
        const o = f.map((k) => k.offset as number)
        expect(o[0]).toBe(0)
        expect(o[o.length - 1]).toBe(1)
        expect(o.every((v, i) => i === 0 || v > o[i - 1])).toBe(true)
    })
})

import { describe, expect, it } from "vitest"
import { RECT, SEG, noiseStrip, rng, wavyPose, wobbleCss } from "../fx"

const count = (poly: string) => poly.replace(/^polygon\(|\)$/g, "").split(",").length

describe("experimental looks", () => {
    it("is deterministic (same HTML on the server and in the browser)", () => {
        expect(rng(5)()).toBe(rng(5)())
        expect(wavyPose(12)).toBe(wavyPose(12))
        expect(wobbleCss()).toBe(wobbleCss())
    })
    it("keeps the same number of points in every outline, so they morph smoothly", () => {
        expect(count(RECT)).toBe(4 * SEG)
        expect(count(wavyPose(1))).toBe(4 * SEG)
        expect(count(wavyPose(99, 6))).toBe(4 * SEG)
    })
    it("only pulls the waving edges inwards (never past the box)", () => {
        const nums = wavyPose(3).match(/-?\d+(\.\d+)?%/g)!.map(parseFloat)
        expect(Math.min(...nums)).toBeGreaterThanOrEqual(0)
        expect(Math.max(...nums)).toBeLessThanOrEqual(100)
    })
    it("builds a ruler strip as a data URL", () => {
        const u = noiseStrip(7, 173, 26, "#000")
        expect(u.startsWith('url("data:image/svg+xml,')).toBe(true)
        expect(decodeURIComponent(u).match(/<rect /g)).toHaveLength(26)
    })
})

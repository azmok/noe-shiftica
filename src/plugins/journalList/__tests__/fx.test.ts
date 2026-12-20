import { describe, expect, it } from "vitest"
import { AMP, AMP_FOCUS, SEG, fluidOutline, fluidSeed, noiseStrip, rng } from "../fx"

const count = (poly: string) => poly.replace(/^polygon\(|\)$/g, "").split(",").length
const nums = (poly: string) => poly.match(/-?\d+(\.\d+)?%/g)!.map(parseFloat)

describe("experimental looks", () => {
    it("is deterministic for a seed and a time", () => {
        expect(rng(5)()).toBe(rng(5)())
        expect(fluidOutline(fluidSeed(12), 3.5, AMP)).toBe(fluidOutline(fluidSeed(12), 3.5, AMP))
    })
    it("keeps the same number of points at every time and amplitude", () => {
        for (const [t, a] of [[0, 0], [1.2, AMP_FOCUS], [9.7, AMP]]) expect(count(fluidOutline(fluidSeed(1), t, a))).toBe(4 * SEG)
    })
    it("stays inside the box, and moves over time", () => {
        for (let t = 0; t < 20; t += 0.7) {
            const n = nums(fluidOutline(fluidSeed(3), t, AMP))
            expect(Math.min(...n)).toBeGreaterThanOrEqual(0)
            expect(Math.max(...n)).toBeLessThanOrEqual(100)
        }
        expect(fluidOutline(fluidSeed(3), 0, AMP)).not.toBe(fluidOutline(fluidSeed(3), 1, AMP))
    })
    it("waves less on the card that faces the viewer, and not at all at 0", () => {
        // the top edge's points: how far each is pulled down from the box's top
        const depth = (a: number) => Math.max(...nums(fluidOutline(fluidSeed(8), 2, a)).slice(0, 2 * SEG).filter((_, k) => k % 2 === 1))
        expect(depth(AMP_FOCUS)).toBeLessThan(depth(AMP))
        expect(depth(0)).toBe(0)
    })
    it("builds a ruler strip as a data URL", () => {
        const u = noiseStrip(7, 173, 26, "#000")
        expect(u.startsWith('url("data:image/svg+xml,')).toBe(true)
        expect(decodeURIComponent(u).match(/<rect /g)).toHaveLength(26)
    })
})
